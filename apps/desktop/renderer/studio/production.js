'use strict';
// Keep the desktop, Node builder and older plug-ins on the same API.
const AtelierProduction = typeof module === 'undefined'
  ? {...AtelierDesign, ...AtelierLoom, ...AtelierReview, ...AtelierBinder}
  : {
      ...require('../../../../atelier/design/turnaround'),
      ...require('../../../../atelier/shellloom/gates'),
      ...require('../../../../atelier/review/approval'),
      ...require('../../../../atelier/binder/export'),
    };
if (typeof module !== 'undefined') module.exports = AtelierProduction;
