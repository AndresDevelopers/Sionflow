/**
 * .pnpmfile.cjs - pnpm hook for Cloud Functions dependencies.
 *
 * uuid must stay on a dual CJS/ESM release (11.x). uuid@12+ is pure ESM and
 * breaks gaxios@6 / google-gax via require('uuid') → ERR_REQUIRE_ESM.
 * 11.1.1+ also patches GHSA-w5hq-g745-h8pq (buffer bounds in v3/v5/v6).
 */

const UUID_CJS_SAFE = '11.1.1';

function pinUuid(pkg, context) {
  if (pkg.dependencies && pkg.dependencies['uuid']) {
    const prev = pkg.dependencies['uuid'];
    pkg.dependencies['uuid'] = UUID_CJS_SAFE;
    if (prev !== UUID_CJS_SAFE) {
      context.log(`[pnpmfile] ${pkg.name}: uuid ${prev} → ${UUID_CJS_SAFE}`);
    }
  }
}

function readPackage(pkg, context) {
  if (
    pkg.name === 'cloudevents' ||
    pkg.name === 'gaxios' ||
    pkg.name === 'teeny-request' ||
    pkg.name === 'google-gax'
  ) {
    pinUuid(pkg, context);
  }

  // fast-uri: stay on 3.1.9 (not v4). Advisories after 3.1.4 need 3.1.7+.
  if (pkg.dependencies && pkg.dependencies['fast-uri']) {
    const prev = pkg.dependencies['fast-uri'];
    if (prev !== '^3.1.9' && prev !== '3.1.9') {
      pkg.dependencies['fast-uri'] = '^3.1.9';
      context.log(`[pnpmfile] ${pkg.name}: fast-uri ${prev} → ^3.1.9`);
    }
  }

  // fast-xml-parser: GHSA-7cfw-w2rf-f3jc needs 5.12.1+.
  if (pkg.dependencies && pkg.dependencies['fast-xml-parser']) {
    const prev = pkg.dependencies['fast-xml-parser'];
    if (prev !== '^5.12.1' && prev !== '5.12.1') {
      pkg.dependencies['fast-xml-parser'] = '^5.12.1';
      context.log(
        `[pnpmfile] ${pkg.name}: fast-xml-parser ${prev} → ^5.12.1`
      );
    }
  }

  return pkg;
}

module.exports = {
  hooks: {
    readPackage,
  },
};
