const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

let loaderPromise = null;

export function getGoogleMapsKey() {
  return API_KEY;
}

export function hasGoogleMapsKey() {
  return Boolean(API_KEY);
}

export function loadGoogleMaps() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only load in the browser'));
  }
  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }
  if (!API_KEY) {
    return Promise.reject(
      new Error(
        'Google Maps API key is missing. Add VITE_GOOGLE_MAPS_API_KEY to your .env file.'
      )
    );
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-transprice-maps]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps));
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Google Maps'))
      );
      return;
    }

    const script = document.createElement('script');
    window.__transpriceMapsReady = () => {
      delete window.__transpriceMapsReady;
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error('Google Maps loaded without a maps namespace'));
      }
    };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      API_KEY
    )}&libraries=places&loading=async&callback=__transpriceMapsReady`;
    script.async = true;
    script.defer = true;
    script.dataset.transpriceMaps = 'true';
    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Failed to load Google Maps'));
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}
