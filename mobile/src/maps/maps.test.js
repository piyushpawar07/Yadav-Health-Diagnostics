import { buildLabMapHtml, buildPinPickerHtml } from './mapPages';
import { directionsUrl, hasCoordinates, labDirectionsUrl, labMapLink } from './mapUrls';

const lab = {
  labName: 'Yadav Health Diagnostics',
  address: 'Shop no 01, Jayagaon Road, Aundh, Pin - 415510',
  googleMapLink: 'https://goo.gl/maps/GjR9JTKHwiiP5Cu18?g_st=ac',
  latitude: 17.541625,
  longitude: 74.330703,
};

describe('Google Maps links', () => {
  it('sends directions to the same coordinates the map shows', () => {
    expect(labDirectionsUrl(lab)).toBe('https://www.google.com/maps/dir/?api=1&destination=17.541625%2C74.330703&dir_action=navigate');
    expect(directionsUrl(17.5, 74.3)).toBe('https://www.google.com/maps/dir/?api=1&destination=17.5%2C74.3&dir_action=navigate');
  });

  it('uses the written address when the lab has no coordinates', () => {
    expect(labDirectionsUrl({ ...lab, latitude: 0, longitude: 0 })).toContain(encodeURIComponent('Shop no 01'));
  });

  it("opens the admin's own Google Maps link, but never one that is not https", () => {
    expect(labMapLink(lab)).toBe(lab.googleMapLink);
    expect(labMapLink({ ...lab, googleMapLink: 'javascript:alert(1)' })).toBe('https://maps.google.com/?q=17.541625%2C74.330703');
  });

  it('only accepts real coordinates', () => {
    expect(hasCoordinates(lab)).toBe(true);
    expect(hasCoordinates({ latitude: 0, longitude: 0 })).toBe(false);
    expect(hasCoordinates({ latitude: 95, longitude: 10 })).toBe(false);
    expect(hasCoordinates({ latitude: NaN, longitude: 10 })).toBe(false);
  });
});

describe('map pages', () => {
  it('pins the lab at its coordinates, with its name shown as plain text', () => {
    const html = buildLabMapHtml(lab);
    expect(html).toContain('var start = {"lat":17.541625,"lng":74.330703}');
    expect(html).toContain('var draggable = false');
    expect(html).toContain('var label = "Yadav Health Diagnostics"');
    expect(html).toContain('text.textContent = label');
  });

  it('cannot be broken by a lab name containing HTML', () => {
    const html = buildLabMapHtml({ ...lab, labName: '</script><img src=x onerror=alert(1)>' });
    expect(html).not.toContain('</script><img');
    expect(html).toContain('var label = "\\u003c/script\\u003e\\u003cimg src=x onerror=alert(1)\\u003e"');
  });

  it('lets the patient move the home-visit pin', () => {
    const html = buildPinPickerHtml({ latitude: 17.54, longitude: 74.33 });
    expect(html).toContain('var draggable = true');
    expect(html).toContain('window.recenterPin');
  });

  it('puts positions in the page as numbers only', () => {
    const html = buildPinPickerHtml({ latitude: '28.5"};alert(1)//', longitude: 77 });
    expect(html).toContain('var start = {"lat":null,"lng":77}');
    expect(html).not.toContain('alert(1)//');
  });

  it('includes Leaflet from the app and the website map tiles, and loads no outside script', () => {
    const html = buildLabMapHtml(lab);
    expect(html).toContain('Leaflet 1.9.4');
    expect(html).toContain('World_Imagery');
    expect(html).toContain('tile.openstreetmap.org');
    expect(html).not.toMatch(/<script[^>]+src=/);
  });
});
