import { renderHook } from '@testing-library/react-native';
import { useStaffGate } from './useStaffGate';

async function tapAt(times) {
  const onUnlock = jest.fn();
  let clock = 0;
  const { result } = await renderHook(() => useStaffGate(onUnlock, () => clock));
  for (const time of times) {
    clock = time;
    result.current();
  }
  return onUnlock;
}

describe('useStaffGate', () => {
  it('opens after three quick taps, like the website logo', async () => {
    expect(await tapAt([10000, 10500, 11000])).toHaveBeenCalledTimes(1);
  });

  it('starts counting again when taps are more than 2 seconds apart', async () => {
    expect(await tapAt([10000, 12500, 15000])).not.toHaveBeenCalled();
  });

  it('needs three new taps after opening', async () => {
    expect(await tapAt([10000, 10100, 10200, 10300, 10400])).toHaveBeenCalledTimes(1);
  });
});
