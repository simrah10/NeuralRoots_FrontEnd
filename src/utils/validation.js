/**
 * Farmer-friendly validation for Crop & Farmer Details Form.
 */

import { toQuintals } from './calculations.js';

export function validateCropForm(form) {
  const errors = {};

  if (!form.location || form.location.trim().length < 2) {
    errors.location = 'Please enter your village, town, or district.';
  }

  if (!form.cropId) {
    errors.cropId = 'Please select the crop you want to sell.';
  }

  const qty = Number(form.quantity);
  if (!form.quantity || Number.isNaN(qty) || qty <= 0) {
    errors.quantity = 'Enter a quantity greater than 0.';
  } else {
    const qtyQuintals = toQuintals(qty, form.unit);
    if (qtyQuintals < 0.2) {
      errors.quantity = 'Please enter at least 20 kg (0.2 quintals) for market comparison.';
    } else if (qtyQuintals > 5000) {
      errors.quantity = 'Quantity seems very large (max 5,000 quintals). Please double-check your unit.';
    }
  }

  if (!form.qualityGrade) {
    errors.qualityGrade = 'Please choose a crop quality grade.';
  }

  if (!form.harvestDate) {
    errors.harvestDate = 'Please select your harvest date.';
  }

  const waitDays = Number(form.maxWaitDays);
  if (form.maxWaitDays === '' || Number.isNaN(waitDays) || waitDays < 0 || waitDays > 90) {
    errors.maxWaitDays = 'Wait days must be between 0 and 90.';
  }

  if (!form.storageAvailability) {
    errors.storageAvailability = 'Please choose your storage availability.';
  }

  return errors;
}
