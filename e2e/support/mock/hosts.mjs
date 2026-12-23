// In a file of its own: api.mjs loads the fixtures, which load mockBackend.mjs, which needs this.

/** Is this the mock, by any name it has? Two of them are the APIs of the two addresses (story 8.1). */
export const isMockApi = (href) => /^http:\/\/(127\.0\.0\.1|localhost|api\.(koott|mykoott)\.localhost):5999\/api(\/|$)/.test(href);
