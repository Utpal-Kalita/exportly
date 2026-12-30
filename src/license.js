/* Exportly — entitlement hook.
   Selling is not wired up. This file is the single place a licence check will
   live, and it is inert until ENABLED is flipped to true in a later release.
   Nothing here makes a network call. */
(function () {
  'use strict';
  const E = window.EXPORTLY;

  const License = {
    ENABLED: false,
    PRO_FEATURES: ['pdf', 'docx', 'exportAll', 'filenameTemplate'],
    FREE_FORMATS: ['md'],

    isPro: function () {
      if (!License.ENABLED) return true;
      const license = E.settings && E.settings.license;
      return !!(license && license.valid && (!license.expires || new Date(license.expires) > new Date()));
    },

    allows: function (feature) {
      if (!License.ENABLED) return true;
      if (License.PRO_FEATURES.indexOf(feature) === -1) return true;
      return License.isPro();
    },

    formatAllowed: function (format) {
      if (!License.ENABLED) return true;
      if (format === 'md') return true;
      return License.isPro();
    },

    label: function () {
      if (!License.ENABLED) return '';
      return License.isPro() ? 'Pro' : 'Free';
    }
  };

  E.license = License;
})();
