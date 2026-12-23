import { kindOf, minutesOf, placeOf } from '../shared';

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

describe('minutesOf', () => {
  const booked = (package_type, session_type = 'individual') => minutesOf({ session_type, package: { package_type } });

  it.each([
    ['psychiatry_15', 15], ['psychiatry_15_package_3', 15], ['psychiatry_30', 30],
    ['couple', 80], ['couple_package_3', 80],
    ['cs_init_parent', 60], ['cs_init_child', 90], ['cs_init_family', 120], ['cs_init_1_child', 90],
    ['cs_fu_1_parent', 60], ['cs_fu_1_child', 60], ['cs_fu_1_family', 90],
  ])('takes the length of the package booked: %s is %i', (type, minutes) => {
    expect(booked(type)).toBe(minutes);
  });

  it('falls back to the kind of session when the package names no length', () => {
    expect(booked('individual')).toBe(50);
    expect(booked('package_3')).toBe(50);
    expect(booked('package_3', 'couple')).toBe(80);
    expect(minutesOf({ session_type: 'couple' })).toBe(80);
    expect(minutesOf({ package: null })).toBe(50);
    expect(minutesOf(null)).toBe(50);
  });

  it('is the length koott-b sends, where it sends one (story 5.8)', () => {
    expect(minutesOf({ session_minutes: 45, session_type: 'couple', package: { package_type: 'cs_init_child' } })).toBe(45);
    expect(kindOf({ session_minutes: 100 })).toBe('Video call · 100 min');
    expect(minutesOf({ session_minutes: null, package: { package_type: 'cs_init_child' } })).toBe(90);
  });

  it('is the length on the session cards too', () => {
    expect(kindOf({ package: { package_type: 'psychiatry_15' } })).toBe('Video call · 15 min');
  });
});
