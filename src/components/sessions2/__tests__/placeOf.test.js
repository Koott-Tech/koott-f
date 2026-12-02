import { kindOf, placeOf } from '../shared';

const ADDRESS = 'First Floor Koott Office, Kochi';
const SEARCH = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;

describe('placeOf', () => {
  it('uses the stored Maps link for an in-person session that has one', () => {
    const s = { session_place: 'in_person', location: { address: ADDRESS, maps_url: 'https://maps.app.goo.gl/abc' } };
    expect(placeOf(s)).toEqual({ inPerson: true, address: ADDRESS, mapsUrl: 'https://maps.app.goo.gl/abc' });
  });

  it('falls back to a Maps search for the address when no link is stored', () => {
    const s = { session_place: 'in_person', location: { address: ADDRESS, maps_url: null } };
    expect(placeOf(s)).toEqual({ inPerson: true, address: ADDRESS, mapsUrl: SEARCH });
  });

  it('never uses a stored link that is not http(s)', () => {
    const s = { session_place: 'in_person', location: { address: ADDRESS, maps_url: 'javascript:alert(1)' } };
    expect(placeOf(s).mapsUrl).toBe(SEARCH);
  });

  it('is in person with no address and no link when no location is sent', () => {
    expect(placeOf({ session_place: 'in_person' })).toEqual({ inPerson: true, address: '', mapsUrl: '' });
    expect(placeOf({ session_place: 'in_person', location: { address: '  ', maps_url: 'https://maps.app.goo.gl/abc' } }))
      .toEqual({ inPerson: true, address: '', mapsUrl: '' });
  });

  it('is not in person for online, legacy (null) or missing sessions', () => {
    const online = { inPerson: false, address: '', mapsUrl: '' };
    expect(placeOf({ session_place: 'online', location: { address: ADDRESS } })).toEqual(online);
    expect(placeOf({ session_place: null })).toEqual(online);
    expect(placeOf({})).toEqual(online);
    expect(placeOf(null)).toEqual(online);
  });
});

describe('kindOf', () => {
  it('says In-person for an in-person session', () => {
    expect(kindOf({ session_place: 'in_person' })).toBe('In-person · 50 min');
    expect(kindOf({ session_place: 'in_person', session_type: 'couple' })).toBe('In-person · 80 min');
  });

  it('still says Video call for online and legacy (null) sessions', () => {
    expect(kindOf({ session_place: 'online' })).toBe('Video call · 50 min');
    expect(kindOf({ session_place: null })).toBe('Video call · 50 min');
    expect(kindOf({})).toBe('Video call · 50 min');
  });
});
