// Jest only. NEXT_PUBLIC_API_URL is required everywhere (lib/api/config, AD-7);
// tests that call the API client mock fetch, so they get a fixed address that
// goes nowhere. A test about the setting itself changes or deletes it.
process.env.NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://api.test/api';
