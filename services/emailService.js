'use strict';
const dns = require('dns').promises;

// Common disposable email domains
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com','guerrillamail.com','tempmail.com','throwaway.email',
  'trashmail.com','fakeinbox.com','sharklasers.com','guerrillamailblock.com',
  'grr.la','guerrillamail.info','guerrillamail.biz','guerrillamail.de',
  'guerrillamail.net','guerrillamail.org','spam4.me','yopmail.com',
  'yopmail.fr','cool.fr.nf','jetable.fr.nf','nospam.ze.tc','nomail.xl.cx',
  'mega.zik.dj','speed.1s.fr','courriel.fr.nf','moncourrier.fr.nf',
  'monemail.fr.nf','monmail.fr.nf','dispostable.com','mailnull.com',
  'spamavert.com','tempr.email','discard.email','spamgourmet.com',
  'spamgourmet.net','spamgourmet.org','spamex.com','spamfree24.org',
  'spamfree24.de','spamfree24.net','spamfree24.info','spamfree.eu',
  '10minutemail.com','10minutemail.net','10minutemail.org',
  'mailnesia.com','mailnull.com','spamevader.com',
]);

/**
 * Validate an email address and check MX records.
 */
async function analyzeEmail(email) {
  const atIndex = email.lastIndexOf('@');
  const domain  = atIndex >= 0 ? email.slice(atIndex + 1).toLowerCase() : null;
  if (!domain) return { valid: false, reason: 'Missing domain part' };

  const isDisposable = DISPOSABLE_DOMAINS.has(domain);

  // Resolve MX records
  let mxRecords = [];
  let mxValid = false;
  try {
    mxRecords = await dns.resolveMx(domain);
    mxValid = mxRecords.length > 0;
  } catch {
    mxValid = false;
  }

  // Try A record as fallback
  let domainExists = mxValid;
  if (!domainExists) {
    try {
      await dns.resolve4(domain);
      domainExists = true;
    } catch {
      domainExists = false;
    }
  }

  // Rough domain age via RDAP (best-effort, no error propagation)
  let domainInfo = null;
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const data = await res.json();
      const regEvent = (data.events || []).find(e => e.eventAction === 'registration');
      if (regEvent) {
        const registered = new Date(regEvent.eventDate);
        const ageMs = Date.now() - registered.getTime();
        const years = Math.floor(ageMs / (1000 * 60 * 60 * 24 * 365));
        const months = Math.floor((ageMs % (1000 * 60 * 60 * 24 * 365)) / (1000 * 60 * 60 * 24 * 30));
        domainInfo = { registered: regEvent.eventDate.split('T')[0], age_years: years, age_months: months };
      }
    }
  } catch {
    // ignore
  }

  return {
    email,
    domain,
    valid_format: true,
    mx_valid: mxValid,
    domain_exists: domainExists,
    is_disposable: isDisposable,
    mx_records: mxRecords.slice(0, 3).map(r => ({ host: r.exchange, priority: r.priority })),
    domain_info: domainInfo,
  };
}

module.exports = { analyzeEmail };
