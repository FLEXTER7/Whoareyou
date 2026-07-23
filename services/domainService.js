'use strict';
const dns = require('dns').promises;

/**
 * Domain lookup: RDAP WHOIS + DNS records.
 */
async function lookupDomain(domain) {
  const [rdap, dns_] = await Promise.allSettled([fetchRDAP(domain), fetchDNS(domain)]);

  return {
    domain,
    whois: rdap.status === 'fulfilled' ? rdap.value : null,
    dns:   dns_.status  === 'fulfilled' ? dns_.value  : null,
  };
}

async function fetchRDAP(domain) {
  const url = `https://rdap.org/domain/${encodeURIComponent(domain)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const data = await res.json();

  const registrar = (data.entities || []).find(e => (e.roles || []).includes('registrar'));

  // Extract events (registered, expiration, last changed)
  const events = {};
  for (const ev of data.events || []) {
    if (ev.eventAction === 'registration')  events.registered = ev.eventDate;
    if (ev.eventAction === 'expiration')    events.expires    = ev.eventDate;
    if (ev.eventAction === 'last changed')  events.updated    = ev.eventDate;
  }

  return {
    handle:     data.handle || domain,
    status:     (data.status || []).join(', ') || 'unknown',
    registrar:  registrar ? (registrar.vcardArray?.[1]?.find(f => f[0] === 'fn')?.[3] || 'unknown') : 'unknown',
    registered: events.registered ? events.registered.split('T')[0] : null,
    expires:    events.expires    ? events.expires.split('T')[0]    : null,
    updated:    events.updated    ? events.updated.split('T')[0]    : null,
    nameservers: (data.nameservers || []).map(ns => ns.ldhName).filter(Boolean),
  };
}

async function fetchDNS(domain) {
  const [a, mx, txt, ns] = await Promise.allSettled([
    dns.resolve4(domain),
    dns.resolveMx(domain),
    dns.resolveTxt(domain),
    dns.resolveNs(domain),
  ]);

  return {
    a:   a.status   === 'fulfilled' ? a.value   : [],
    mx:  mx.status  === 'fulfilled' ? mx.value  : [],
    txt: txt.status === 'fulfilled' ? txt.value.map(r => r.join('')) : [],
    ns:  ns.status  === 'fulfilled' ? ns.value  : [],
  };
}

module.exports = { lookupDomain };
