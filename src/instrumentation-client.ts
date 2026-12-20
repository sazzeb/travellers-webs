import { trackPlatformRequests } from './lib/request-progress';

// Install before hydration so even the first results-page refresh is tracked.
window.fetch = trackPlatformRequests(window.fetch.bind(window));
