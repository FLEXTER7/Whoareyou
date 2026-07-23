'use strict';

/**
 * IP geolocation using ip-api.com (free, no key required).
 * Returns a normalised result object.
 */
async function lookupIP(ip) {
  // ip-api.com free tier only supports HTTP (HTTPS requires a paid plan)
  const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,country,countryCode,regionName,city,zip,lat,lon,isp,org,as,query,mobile,proxy,hosting`;

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`ip-api.com responded ${res.status}`);

  const data = await res.json();
  if (data.status !== 'success') throw new Error(data.message || 'IP lookup failed');

  return {
    ip: data.query,
    country: data.country,
    country_code: data.countryCode,
    region: data.regionName,
    city: data.city,
    zip: data.zip,
    lat: data.lat,
    lon: data.lon,
    isp: data.isp,
    org: data.org,
    asn: data.as,
    is_mobile: data.mobile,
    is_proxy: data.proxy,
    is_hosting: data.hosting,
  };
}

module.exports = { lookupIP };
