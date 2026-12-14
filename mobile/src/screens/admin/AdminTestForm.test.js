import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AdminTestsScreen } from './AdminTestsScreen';

// The category and specimen pickers of the admin test form. The lists come from the server
// (catalogOptions); this is a shortened copy in the server's shape. scripts/check-test-catalog.mjs
// checks the real lists and that these rules give the server's answers.
let mockReplies;
const mockWrite = jest.fn();
jest.mock('../../api/admin', () => ({ useAdminData: kind => mockReplies[kind], useAdminWrite: () => mockWrite }));

const catalogOptions = {
  categories: [{ id: 'biochemistry', label: 'Biochemistry' }, { id: 'hematology', label: 'Hematology' }, { id: 'other', label: 'Other' }],
  specimens: [{ id: 'serum', label: 'Serum' }, { id: 'plasma', label: 'Plasma' }, { id: 'whole_blood', label: 'Whole Blood' }, { id: 'bone_marrow', label: 'Bone Marrow' }, { id: 'other', label: 'Other (Specify)' }],
  categorySpecimens: { biochemistry: ['serum', 'plasma', 'whole_blood', 'other'], hematology: ['whole_blood', 'bone_marrow', 'other'], other: ['serum', 'plasma', 'whole_blood', 'bone_marrow', 'other'] },
  otherSpecimenId: 'other',
  maxOtherLength: 200,
};
const lipid = { id: 't2', testName: 'Lipid', category: 'Biochemistry', categoryId: 'biochemistry', description: 'Lipids', preparationInstructions: 'Fast', basePrice: 100, sellingPrice: 400, sampleType: 'Serum', specimenTypes: ['serum'], sampleTypeOther: '', specimenException: false, reportTime: '12 Hours', isActive: true };
const older = { id: 't1', testName: 'CBC', category: 'Haematology', categoryId: 'hematology', description: 'Count', preparationInstructions: 'None', basePrice: 80, sellingPrice: 300, sampleType: 'Whole Blood (EDTA)', specimenTypes: ['whole_blood'], sampleTypeOther: '', specimenException: false, reportTime: '24h', isActive: true };
const vitamins = { ...older, id: 't6', testName: 'Vitamin D', category: 'Vitamins', categoryId: null, sampleType: 'Serum', specimenTypes: ['serum'] };
const ready = data => ({ data, isPending: false, isError: false, refetch: jest.fn(), isRefetching: false });

beforeEach(() => {
  jest.clearAllMocks();
  mockWrite.mockResolvedValue({});
  mockReplies = { tests: ready({ tests: [lipid, older, vitamins], catalogOptions }) };
});

const openPicker = label => fireEvent.press(screen.getByRole('button', { name: label }));

it('offers only the category’s specimens, asks for the "Other" text, and sends identifiers', async () => {
  await render(<AdminTestsScreen />);
  await fireEvent.press(screen.getByText('Add test'));
  await openPicker('Category');
  await fireEvent.press(screen.getByRole('radio', { name: 'Hematology' }));
  await openPicker('Sample type');
  expect(screen.queryByRole('checkbox', { name: 'Serum' })).toBeNull();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Whole Blood' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Other (Specify)' }));
  await fireEvent.press(screen.getByText('Done'));
  await fireEvent.changeText(screen.getByLabelText('Test name'), 'Peripheral smear');
  await fireEvent.press(screen.getByText('Save test'));
  expect(screen.getByText('Describe the "Other" specimen type.')).toBeTruthy();
  expect(mockWrite).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Other specimen type'), 'Slide');
  await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('post', '/api/admin/tests', expect.objectContaining({
    testName: 'Peripheral smear', category: 'Hematology', specimenTypes: ['whole_blood', 'other'], sampleTypeOther: 'Slide', specimenException: false,
  })));
});

it('removes specimens the new category does not use, and allows them again as an exception', async () => {
  await render(<AdminTestsScreen />);
  await fireEvent.press(screen.getByText('Edit Lipid'));
  await openPicker('Category');
  await fireEvent.press(screen.getByRole('radio', { name: 'Hematology' }));
  expect(screen.getByText('Removed because they are not defaults for Hematology: Serum')).toBeTruthy();
  await fireEvent.press(screen.getByText('Save test'));
  expect(screen.getByText('Choose at least one sample specimen type.')).toBeTruthy();

  await fireEvent(screen.getByLabelText("Test-specific exception: allow specimen types outside this category's defaults"), 'valueChange', true);
  await openPicker('Sample type');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Serum' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Plasma' }));
  await fireEvent.press(screen.getByText('Done'));
  await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/tests/t2', expect.objectContaining({
    category: 'Hematology', specimenTypes: ['serum', 'plasma'], specimenException: true,
  })));
});

it('sends older categories and specimen text back exactly as stored when they are not changed', async () => {
  await render(<AdminTestsScreen />);
  await fireEvent.press(screen.getByText('Edit CBC'));
  expect(screen.getByText('Saved specimen text: "Whole Blood (EDTA)". It stays as it is unless you change the specimen types.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Selling price'), '320');
  await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/tests/t1', expect.objectContaining({ category: 'Haematology', sampleType: 'Whole Blood (EDTA)', sellingPrice: '320' })));
  expect(mockWrite.mock.calls[0][2]).not.toHaveProperty('specimenTypes');

  mockWrite.mockClear();
  await fireEvent.press(screen.getByText('Edit Vitamin D'));
  await openPicker('Category');
  expect(screen.getByRole('radio', { name: 'Vitamins (current, not in the list)' })).toBeTruthy();
  await fireEvent.press(screen.getByText('Done'));
  await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/tests/t6', expect.objectContaining({ category: 'Vitamins', sampleType: 'Serum' })));
});

it('filters the list by category and shows older entries as typed', async () => {
  await render(<AdminTestsScreen />);
  expect(screen.getByText('Whole Blood (EDTA) · 24h')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Vitamins' }));
  expect(screen.queryByText('Lipid')).toBeNull();
  expect(screen.getByText('Vitamin D')).toBeTruthy();
});

it('falls back to typed fields when the server sends no category list', async () => {
  mockReplies = { tests: ready({ tests: [lipid], catalogOptions: null }) };
  await render(<AdminTestsScreen />);
  await fireEvent.press(screen.getByText('Add test'));
  expect(screen.getByText(/did not send the category list/)).toBeTruthy();
  expect(screen.getByLabelText('Category')).toBeTruthy();
});
