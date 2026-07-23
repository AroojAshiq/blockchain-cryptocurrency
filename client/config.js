// Parcel (port 1234) is a separate origin from the Express API (port 3000).
// When the UI is served by Express itself (or a peer), same-origin '' is correct.
const API_URL =
  typeof window !== 'undefined' && window.location.port === '1234'
    ? 'http://localhost:3000'
    : ''

export default API_URL
