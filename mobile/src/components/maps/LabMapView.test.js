import { render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { LabMapView, onMapNavigation } from './LabMapView';

const lab = {
  labName: 'Yadav Health Diagnostics',
  address: 'Shop no 01, Jayagaon Road, Aundh, Pin - 415510',
  googleMapLink: 'https://goo.gl/maps/GjR9JTKHwiiP5Cu18?g_st=ac',
  latitude: 17.541625,
  longitude: 74.330703,
};

// React Native's test setup already replaces Linking.openURL, and spyOn reuses that stand-in,
// so its call records are cleared before each test
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
});

describe('LabMapView', () => {
  it("shows a map page pinned at the lab's coordinates", async () => {
    await render(<LabMapView labInfo={lab} />);
    const { html } = screen.getByTestId('webview').props.source;
    expect(html).toContain('var start = {"lat":17.541625,"lng":74.330703}');
    expect(html).toContain('var label = "Yadav Health Diagnostics"');
  });

  it('explains when the lab has no map location, and still offers Google Maps', async () => {
    await render(<LabMapView labInfo={{ ...lab, latitude: 0, longitude: 0 }} />);
    expect(screen.queryByTestId('webview')).toBeNull();
    expect(screen.getByText(/has not set its map location/)).toBeTruthy();
    expect(screen.getByLabelText('Open in Google Maps')).toBeTruthy();
  });

  it('opens links tapped in the map outside the app', () => {
    expect(onMapNavigation({ url: 'https://www.openstreetmap.org/copyright' })).toBe(false);
    expect(Linking.openURL).toHaveBeenCalledWith('https://www.openstreetmap.org/copyright');
  });

  it('never opens other kinds of links', () => {
    expect(onMapNavigation({ url: 'intent://evil#Intent;end' })).toBe(false);
    expect(Linking.openURL).not.toHaveBeenCalled();
  });
});
