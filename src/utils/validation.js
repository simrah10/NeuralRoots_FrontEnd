/**
 * Farmer-friendly validation for Crop & Farmer Details Form.
 */

import { toQuintals } from './calculations.js';

export function validateCropForm(form, t) {
  const msg = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  const errors = {};

  if (!form.location || form.location.trim().length < 2) {
    errors.location = msg('validation.location', 'Please enter your village, town, or district.');
  }

  if (!form.cropId) {
    errors.cropId = msg('validation.cropId', 'Please select the crop you want to sell.');
  }

  const qty = Number(form.quantity);
  if (!form.quantity || Number.isNaN(qty) || qty <= 0) {
    errors.quantity = msg('validation.quantityPositive', 'Enter a quantity greater than 0.');
  } else {
    const qtyQuintals = toQuintals(qty, form.unit);
    if (qtyQuintals < 0.2) {
      errors.quantity = msg(
        'validation.quantityMin',
        'Please enter at least 20 kg (0.2 quintals) for market comparison.'
      );
    } else if (qtyQuintals > 5000) {
      errors.quantity = msg(
        'validation.quantityMax',
        'Quantity seems very large (max 5,000 quintals). Please double-check your unit.'
      );
    }
  }

  if (!form.qualityGrade) {
    errors.qualityGrade = msg('validation.qualityGrade', 'Please choose a crop quality grade.');
  }

  if (!form.harvestDate) {
    errors.harvestDate = msg('validation.harvestDate', 'Please select your harvest date.');
  }

  const waitDays = Number(form.maxWaitDays);
  if (form.maxWaitDays === '' || Number.isNaN(waitDays) || waitDays < 0 || waitDays > 90) {
    errors.maxWaitDays = msg('validation.maxWaitDays', 'Wait days must be between 0 and 90.');
  }

  if (!form.storageAvailability) {
    errors.storageAvailability = msg(
      'validation.storageAvailability',
      'Please choose your storage availability.'
    );
  }

  return errors;
}
