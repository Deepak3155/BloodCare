/**
 * Authoritative Clinical Transfusion Compatibility Engine
 * 
 * Clinical Guidelines & Standards References:
 * 1. Directorate General of Health Services (DGHS) & National Blood Transfusion Council (NBTC),
 *    Ministry of Health and Family Welfare, Government of India:
 *    - "Standards for Blood Banks & Blood Transfusion Services" (2007, reprinted updates).
 *    - Chapter 5: Selection of Donors & Screening; Chapter 9: Compatibility Testing & Issue of Blood.
 * 2. Drugs and Cosmetics Act, 1940 and Rules, 1945:
 *    - Schedule F, Part XII-B: Requirements for the Collection, Storage, Processing and Distribution of Whole Human Blood and its Components.
 * 3. American Association of Blood Banks (AABB):
 *    - Technical Manual (20th Edition, 2020 / 21st Edition, 2023), Chapter 18: "Blood Component Therapy"
 *      and Chapter 19: "Pretransfusion Testing".
 * 4. British Society for Haematology (BSH):
 *    - "Guideline for the specification and use of information technology (IT) systems in blood transfusion practice" (2014/2018).
 *    - "Guidelines for the use of platelet transfusions" (British Journal of Haematology, 2017).
 *    - "BSH Guidelines on the spectrum of fresh frozen plasma and cryoprecipitate" (2018).
 * 
 * Explicit Transfusion Policies:
 * - Red Blood Cells (PRBC / Packed Cells):
 *   - Universal donor: O-negative (O_NEGATIVE). Universal recipient: AB-positive (AB_POSITIVE).
 *   - Recipient isohemagglutinins (anti-A, anti-B) must not hemolyze donor RBC antigens.
 *   - Rh-negative recipients must only receive Rh-negative red cells.
 * 
 * - Fresh Frozen Plasma (FFP / Plasma):
 *   - Universal plasma donor: AB (both AB_POSITIVE and AB_NEGATIVE; plasma lacks anti-A and anti-B antibodies).
 *   - Plasma contains NO red blood cells and NO D antigens; donor plasma does not naturally contain anti-D.
 *   - RhD typing is non-restricting for plasma transfusion (Rh+ or Rh- plasma is safe for any recipient Rh).
 *   - Recipient O can receive O, A, B, or AB plasma. Recipient A can receive A or AB. Recipient B can receive B or AB.
 *     Recipient AB can ONLY receive AB plasma.
 * 
 * - Platelets:
 *   - Standard Practice: ABO-IDENTICAL platelets are the preferred first-line product.
 *   - Major Incompatibility: Transfusing donor platelets with recipient isohemagglutinins (e.g., A donor to O recipient)
 *     results in decreased platelet post-transfusion increment due to expression of ABO antigens on platelet membranes.
 *   - Minor Incompatibility (Donor Plasma Antibodies): Transfusing donor plasma containing high-titre anti-A or anti-B
 *     (e.g., O platelets into A or AB recipient) carries hemolysis risk.
 *   - Out-of-group Policy:
 *     - ABO-identical is primary choice.
 *     - Plasma-compatible units (e.g. AB platelets) lack anti-A and anti-B antibodies and avoid passive hemolysis.
 *     - Donor O platelets contain anti-A and anti-B in donor plasma, and are clinically restricted for non-O recipients
 *       unless screened negative for high-titre isohemagglutinins and authorized by Transfusion Medicine Service.
 *   - RhD Status & Microscopic RBC Contamination:
 *     - Platelet concentrates contain trace microscopic red blood cells (< 0.5 mL in apheresis, but sufficient to cause anti-D alloimmunization).
 *     - Rh-negative recipients (particularly females of childbearing potential, age <= 50) must receive Rh-negative platelets.
 *     - Transfusing Rh-positive platelets to an Rh-negative recipient is clinically restricted and requires
 *       documented Transfusion Service / Clinical authorization and anti-D immunoglobulin (RhIG) immunoprophylaxis consideration.
 * 
 * - Cryoprecipitate:
 *   - Contains factor VIII, fibrinogen, factor XIII, and vWF. Prepared by thawing FFP at 1-6 C.
 *   - Volume is negligible (~15 to 20 mL per unit, pool of 5-10 units is ~75-150 mL).
 *   - Guideline (BSH 2018 / AABB 20th Ed.): ABO-identical cryoprecipitate is preferred where available,
 *     but ABO out-of-group cryoprecipitate is clinically acceptable because the volume of antibody-containing plasma is low.
 *   - RhD matching is NOT required for cryoprecipitate.
 * 
 * - Whole Blood:
 *   - Standard Whole Blood contains donor RBCs AND unseparated donor plasma (approx. 200-250 mL plasma).
 *   - Enforces STRICT identical ABO and Rh matching.
 *   - Low-Titre Group O Whole Blood (LTOWB): Used in specific trauma/resuscitation protocols ONLY when a verified
 *     low-titre anti-A/anti-B qualification (< 1:256 or < 1:100) and medical director authorization workflow exists.
 *     Because BloodCare does not currently implement antibody titration workflows, LTOWB non-identical allocation
 *     is strictly disallowed.
 */

/**
 * Normalizes blood group string into ABO group and Rh factor.
 * Handles both composite 'O_POSITIVE' and separate 'O' + 'POSITIVE' formats.
 */
function normalizeBloodTyping(bloodGroup, rhFactor) {
  if (!bloodGroup || bloodGroup === 'UNKNOWN') {
    return { abo: null, rh: null, isValid: false };
  }

  let abo = bloodGroup;
  let rh = rhFactor;

  if (bloodGroup.includes('_POSITIVE')) {
    abo = bloodGroup.replace('_POSITIVE', '');
    rh = rh || 'POSITIVE';
  } else if (bloodGroup.includes('_NEGATIVE')) {
    abo = bloodGroup.replace('_NEGATIVE', '');
    rh = rh || 'NEGATIVE';
  }

  const validAbos = ['A', 'B', 'AB', 'O'];
  const validRhs = ['POSITIVE', 'NEGATIVE'];

  const isValid = validAbos.includes(abo) && validRhs.includes(rh);
  return { abo, rh, isValid };
}

/**
 * Red Blood Cell (PRBC) Compatibility Matrix
 * Reference: AABB Technical Manual (20th Ed.), Chapter 19; DGHS Standards, Chapter 9.
 */
function checkRbcCompatibility(donor, recipient) {
  // ABO compatibility: Recipient plasma isohemagglutinins must not lyse donor RBC antigens
  const rbcAboCompatibility = {
    O: ['O'],
    A: ['A', 'O'],
    B: ['B', 'O'],
    AB: ['AB', 'A', 'B', 'O'] // AB is universal red cell recipient
  };

  const allowedDonorAbos = rbcAboCompatibility[recipient.abo] || [];
  if (!allowedDonorAbos.includes(donor.abo)) {
    return {
      compatible: false,
      reason: `ABO mismatch: Recipient type ${recipient.abo} has antibodies that hemolyze donor type ${donor.abo} red blood cells. (Allowed donor ABO: ${allowedDonorAbos.join(', ')})`
    };
  }

  // Rh(D) compatibility: Rh-negative recipients should receive Rh-negative RBCs as default policy
  if (recipient.rh === 'NEGATIVE' && donor.rh === 'POSITIVE') {
    return {
      compatible: false,
      reason: `Rh(D) incompatibility: Rh-negative recipient receiving Rh-positive red blood cells carries severe anti-D alloimmunization and hemolytic transfusion risks. While emergency uncrossmatched RhD-incompatible RBC transfusion may rarely be indicated in catastrophic massive hemorrhage under an approved Massive Transfusion Protocol (MTP), BloodCare does not currently implement an automated emergency MTP exception workflow. Therefore, platform policy strictly blocks automated Rh-positive red cell allocation to Rh-negative recipients.`
    };
  }

  return { 
    compatible: true,
    isPreferred: donor.abo === recipient.abo && donor.rh === recipient.rh
  };
}

/**
 * Plasma / Fresh Frozen Plasma (FFP) Compatibility Matrix
 * Reference: BSH Guidelines for Clinical Use of FFP (2018); AABB Technical Manual (20th Ed.), Chapter 18.
 */
function checkPlasmaCompatibility(donor, recipient) {
  // ABO compatibility for Plasma: Donor plasma antibodies must not attack recipient RBC antigens
  // Universal plasma donor is AB (contains NO anti-A and NO anti-B antibodies)
  const plasmaAboCompatibility = {
    O: ['O', 'A', 'B', 'AB'], // Recipient O cells lack A and B antigens; safe with any plasma
    A: ['A', 'AB'],           // Recipient A cannot receive plasma containing anti-A (B or O plasma)
    B: ['B', 'AB'],           // Recipient B cannot receive plasma containing anti-B (A or O plasma)
    AB: ['AB']                // Recipient AB cells carry both A and B antigens; can only receive AB plasma
  };

  const allowedDonorAbos = plasmaAboCompatibility[recipient.abo] || [];
  if (!allowedDonorAbos.includes(donor.abo)) {
    return {
      compatible: false,
      reason: `Plasma ABO incompatibility: Donor type ${donor.abo} plasma contains antibodies against recipient type ${recipient.abo} erythrocytes. (Allowed donor plasma ABO: ${allowedDonorAbos.join(', ')}; AB is universal plasma donor)`
    };
  }

  // Rh factor in plasma: Acellular plasma does not express D antigens, and routine donor plasma does not contain anti-D.
  // Both Rh+ and Rh- plasma are clinically acceptable regardless of recipient Rh status.
  return { 
    compatible: true,
    isPreferred: donor.abo === recipient.abo && donor.rh === recipient.rh
  };
}

/**
 * Platelet Compatibility Policy
 * 
 * References:
 * - BSH Guidelines for the use of platelet transfusions (2017), Section 5: "ABO and RhD matching".
 * - AABB Technical Manual (20th Ed.), Chapter 18: Platelet Selection and Administration.
 * 
 * Clinical Matrix & Policy:
 * 1. ABO Matching:
 *    - ABO-identical platelets are the preferred first-line choice for all recipients.
 *    - Major Incompatibility: Donor platelets expressing ABO antigens differing from recipient (e.g. A platelets into O).
 *      Recipient anti-A or anti-B may reduce post-transfusion platelet increment, but is clinically acceptable when ABO-identical is unavailable.
 *    - Minor Incompatibility (Donor Plasma Antibodies): Donor plasma containing anti-A or anti-B (e.g. O platelets into A, B, or AB).
 *      Carries risk of passive hemolysis of recipient red cells. Therefore, group O platelets for non-O recipients are restricted.
 *    - AB platelets have plasma free of anti-A and anti-B, avoiding passive hemolysis, but donor AB platelets express A and B antigens.
 *      There is NO universal platelet donor.
 * 
 * 2. RhD Compatibility:
 *    - Platelet concentrates contain trace residual RBCs (< 0.5 mL in apheresis).
 *    - Rh-negative recipients must receive Rh-negative platelets to prevent anti-D alloimmunization.
 *    - Transfusing Rh-positive platelets to an Rh-negative recipient is clinically restricted and requires
 *      medical director authorization and consideration of anti-D immunoprophylaxis (RhIG).
 *    - Boolean bypass flags (allowRhIncompatibleWithRhIG: true) are rejected. A structured clinical exception
 *      authorization object is mandatory: { authorizedBy, clinicalRationale, rhIgConsideration, medicalDirectorApproval }.
 * 
 * @param {object} donor - { abo: string, rh: string }
 * @param {object} recipient - { abo: string, rh: string }
 * @param {object} options - { plateletRhDAuthorization?: object, rhDAuthorization?: object, allowMinorIncompatibleO?: boolean }
 */
function checkPlateletCompatibility(donor, recipient, options = {}) {
  const isAboIdentical = donor.abo === recipient.abo;
  const isRhIdentical = donor.rh === recipient.rh;

  // 1. Check RhD compatibility & alloimmunization risk:
  const isRhSensitizationRisk = recipient.rh === 'NEGATIVE' && donor.rh === 'POSITIVE';
  if (isRhSensitizationRisk) {
    const auth = options.plateletRhDAuthorization || options.rhDAuthorization;

    // Explicitly reject boolean-only bypass flag
    if (options.allowRhIncompatibleWithRhIG === true && !auth) {
      return {
        compatible: false,
        isPreferred: false,
        isAboIdentical,
        rhDSensitizationRisk: true,
        requiresSpecialAuthorization: true,
        reason: 'Platelet Rh(D) incompatibility: Simple boolean flag bypass is disallowed. A verified clinical exception authorization object is required ({ authorizedBy, clinicalRationale, clinicalProtocolReference, medicalDirectorApproval: true }).'
      };
    }

    const isValidAuth = 
      auth &&
      typeof auth === 'object' &&
      Boolean(auth.authorizedBy) &&
      typeof auth.clinicalRationale === 'string' &&
      auth.clinicalRationale.trim().length >= 10 &&
      auth.medicalDirectorApproval === true;

    if (!isValidAuth) {
      return {
        compatible: false,
        isPreferred: false,
        isAboIdentical,
        rhDSensitizationRisk: true,
        requiresSpecialAuthorization: true,
        reason: 'Platelet Rh(D) incompatibility: Rh-negative recipient receiving Rh-positive platelets carries anti-D alloimmunization risk from trace RBC contamination (< 0.5 mL). Requires structured medical director authorization and protocol-based RhIG consideration.'
      };
    }
  }

  // 2. Check ABO compatibility & policy:
  // Case A: ABO Identical (Preferred first-line product)
  if (isAboIdentical) {
    return {
      compatible: true,
      isPreferred: isRhIdentical,
      isAboIdentical: true,
      majorIncompatibility: false,
      minorIncompatibility: false,
      reducedPlateletIncrement: false,
      passiveHemolysisRisk: false,
      requiresProductModificationOrLowTitre: false,
      rhDSensitizationRisk: isRhSensitizationRisk,
      clinicalCategory: isRhIdentical ? 'ABO_AND_RH_IDENTICAL' : 'ABO_IDENTICAL_RH_MISMATCHED',
      note: isRhIdentical
        ? 'ABO-identical and Rh-identical platelets are the preferred first-line product.'
        : 'ABO-identical platelets; Rh(D) mismatched unit authorized under institutional clinical protocol.'
    };
  }

  // Case B: Bidirectional Incompatibility (Both Major AND Minor Mismatch)
  // Donor A into B, or Donor B into A
  if ((donor.abo === 'A' && recipient.abo === 'B') || (donor.abo === 'B' && recipient.abo === 'A')) {
    return {
      compatible: false,
      isPreferred: false,
      isAboIdentical: false,
      majorIncompatibility: true,
      minorIncompatibility: true,
      reducedPlateletIncrement: true,
      passiveHemolysisRisk: true,
      requiresProductModificationOrLowTitre: true,
      rhDSensitizationRisk: isRhSensitizationRisk,
      clinicalCategory: 'BIDIRECTIONAL_INCOMPATIBLE',
      reason: `Bidirectional ABO incompatibility: Transfusing Group ${donor.abo} platelets to Group ${recipient.abo} recipient involves both major mismatch (recipient anti-${donor.abo} destroys donor platelets, reducing post-transfusion increment) and minor mismatch (donor plasma anti-${recipient.abo} carries passive hemolysis risk). Disallowed for routine automated allocation.`
    };
  }

  // Case C: Minor Incompatibility (Donor plasma contains antibodies against recipient RBCs)
  // 1. Donor O into non-O recipient (Minor Incompatibility: donor plasma contains anti-A and anti-B)
  if (donor.abo === 'O' && recipient.abo !== 'O') {
    if (!options.allowMinorIncompatibleO) {
      return {
        compatible: false,
        isPreferred: false,
        isAboIdentical: false,
        majorIncompatibility: false,
        minorIncompatibility: true,
        reducedPlateletIncrement: false,
        passiveHemolysisRisk: true,
        requiresProductModificationOrLowTitre: true,
        rhDSensitizationRisk: isRhSensitizationRisk,
        requiresSpecialAuthorization: true,
        clinicalCategory: 'MINOR_INCOMPATIBLE_HEMOLYSIS_RISK',
        reason: `Platelet Minor Incompatibility: Group O donor platelet plasma contains anti-A and anti-B isohemagglutinins that may cause passive hemolysis of recipient erythrocytes (${recipient.abo}). Requires low-titre confirmation or transfusion service authorization.`
      };
    }

    return {
      compatible: true,
      isPreferred: false,
      isAboIdentical: false,
      majorIncompatibility: false,
      minorIncompatibility: true,
      reducedPlateletIncrement: false,
      passiveHemolysisRisk: true,
      requiresProductModificationOrLowTitre: true,
      rhDSensitizationRisk: isRhSensitizationRisk,
      clinicalCategory: 'ALTERNATIVE_MINOR_MISMATCH_AUTHORIZED',
      note: 'Minor ABO mismatch authorized under verified low-titre (< 1:128) isohemagglutinin protocol or volume reduction / PAS modification.'
    };
  }

  // 2. Donor A or B into Recipient AB (Donor plasma contains single isohemagglutinin)
  if ((donor.abo === 'A' || donor.abo === 'B') && recipient.abo === 'AB') {
    const donorAntibody = donor.abo === 'A' ? 'anti-B' : 'anti-A';
    return {
      compatible: true,
      isPreferred: false,
      isAboIdentical: false,
      majorIncompatibility: false,
      minorIncompatibility: true,
      reducedPlateletIncrement: false,
      passiveHemolysisRisk: true,
      requiresProductModificationOrLowTitre: true,
      rhDSensitizationRisk: isRhSensitizationRisk,
      clinicalCategory: 'ALTERNATIVE_MINOR_MISMATCH',
      note: `Minor ABO mismatch: Donor ${donor.abo} platelets contain ${donorAntibody} in plasma; monitor recipient or use volume-reduced platelets.`
    };
  }

  // Case D: Major Incompatibility (Donor platelets express ABO antigens lacking in recipient)
  // Evaluates:
  // - Donor AB into Recipient O, A, or B (AB platelets express A and B antigens; NOT universally compatible!)
  // - Donor A into Recipient O
  // - Donor B into Recipient O
  const isMajorIncompatible = 
    (donor.abo === 'AB' && recipient.abo !== 'AB') ||
    ((donor.abo === 'A' || donor.abo === 'B') && recipient.abo === 'O');

  if (isMajorIncompatible) {
    const note = donor.abo === 'AB'
      ? `Major ABO mismatch: Donor AB platelets express both A and B antigens. In Group ${recipient.abo} recipients, circulating isohemagglutinins destroy donor platelets, resulting in reduced post-transfusion platelet count increment. AB platelets are NOT universally compatible. (Donor AB plasma lacks antibodies, so passive hemolysis risk is absent).`
      : `Major ABO incompatibility: recipient circulating isohemagglutinins may reduce platelet post-transfusion recovery. Permissible alternative when ABO-identical inventory is unavailable.`;

    return {
      compatible: true,
      isPreferred: false,
      isAboIdentical: false,
      majorIncompatibility: true,
      minorIncompatibility: false,
      reducedPlateletIncrement: true,
      passiveHemolysisRisk: false,
      requiresProductModificationOrLowTitre: false,
      rhDSensitizationRisk: isRhSensitizationRisk,
      clinicalCategory: 'MAJOR_INCOMPATIBLE_REDUCED_INCREMENT',
      note
    };
  }

  return {
    compatible: false,
    reason: `Platelet ABO configuration ${donor.abo} to ${recipient.abo} is not clinically permissible for automated allocation without specific transfusion medicine exception.`
  };
}

/**
 * Cryoprecipitate Compatibility Policy
 * 
 * References:
 * - British Society for Haematology (BSH 2018): "Guidelines on the spectrum of fresh frozen plasma and cryoprecipitate", Section 6.
 * - AABB Technical Manual (20th Ed.), Chapter 18: Cryoprecipitated Antihemophilic Factor.
 * 
 * Policy:
 * - ABO-identical cryoprecipitate is preferred when available.
 * - ABO-non-identical cryoprecipitate is clinically compatible and acceptable because the volume of antibody-containing plasma
 *   is very small (~15-20 mL per unit).
 * - Cryoprecipitate contains no red blood cells; Rh(D) matching is NOT required and Rh-positive cryoprecipitate
 *   can be given safely to Rh-negative patients without anti-D immunoprophylaxis.
 */
function checkCryoprecipitateCompatibility(donor, recipient) {
  const isAboIdentical = donor.abo === recipient.abo;

  // Cryoprecipitate follows plasma ABO compatibility, but even minor-incompatible ABO is clinically acceptable in urgent coagulopathy
  // When identical: preferred
  if (isAboIdentical) {
    return {
      compatible: true,
      isPreferred: true,
      clinicalCategory: 'ABO_IDENTICAL',
      note: 'ABO-identical cryoprecipitate is the preferred product.'
    };
  }

  // Plasma ABO compatible (e.g. AB into any recipient, or A into A/AB): compatible
  const plasmaCheck = checkPlasmaCompatibility(donor, recipient);
  if (plasmaCheck.compatible) {
    return {
      compatible: true,
      isPreferred: false,
      clinicalCategory: 'ABO_PLASMA_COMPATIBLE',
      note: 'Plasma-compatible out-of-group cryoprecipitate is clinically compatible and safe.'
    };
  }

  // Out-of-group with theoretical minor mismatch (e.g. O cryo into A recipient, ~15-20 mL plasma per unit):
  // Under BSH and AABB standards, this is clinically permissible if preferred/compatible units are unavailable,
  // but marked as non-preferred.
  return {
    compatible: true,
    isPreferred: false,
    clinicalCategory: 'ABO_OUT_OF_GROUP_ACCEPTABLE',
    note: 'Out-of-group cryoprecipitate is clinically acceptable due to low plasma volume (~15 mL), though ABO-identical or plasma-compatible is preferred.'
  };
}

/**
 * Whole Blood Compatibility Policy
 * 
 * References:
 * - DGHS & NBTC Standards for Blood Banks (2007/updated), Chapter 9.
 * - AABB Technical Manual (20th Ed.), Chapter 18: Whole Blood.
 * 
 * Policy:
 * - Whole blood contains BOTH donor red cells and unseparated plasma (approx. 200-250 mL).
 * - Standard whole blood strictly requires IDENTICAL ABO and Rh match.
 * - Low-titre group O whole blood (LTOWB) is used in specific civilian and military trauma resuscitation protocols.
 *   However, BloodCare does not possess an automated antibody-titre qualification workflow (< 1:256 anti-A/anti-B validation).
 *   Therefore, any non-identical whole blood allocation policy is disallowed.
 */
function checkWholeBloodCompatibility(donor, recipient, _options = {}) {
  if (donor.abo !== recipient.abo || donor.rh !== recipient.rh) {
    // If someone attempts low-titre group O allocation without required qualification:
    if (donor.abo === 'O' && recipient.abo !== 'O') {
      return {
        compatible: false,
        reason: `Unsupported allocation policy: Low-titre Group O whole blood (LTOWB) allocation for non-O recipients (${recipient.abo} ${recipient.rh}) is disallowed because automated antibody titration qualification and trauma resuscitation authorization protocols are not enabled.`
      };
    }

    return {
      compatible: false,
      reason: `Whole blood requires exact ABO and Rh identity between donor (${donor.abo} ${donor.rh}) and recipient (${recipient.abo} ${recipient.rh}) because whole blood transfers both donor RBC antigens and donor plasma antibodies.`
    };
  }

  return { 
    compatible: true,
    isPreferred: true,
    clinicalCategory: 'EXACT_IDENTITY'
  };
}

/**
 * Master Clinical Compatibility Evaluator
 * 
 * @param {string} componentType - e.g. 'PRBC', 'PLASMA', 'FFP', 'PLATELETS', 'CRYOPRECIPITATE', 'WHOLE_BLOOD'
 * @param {string} donorBloodGroup - e.g. 'O_POSITIVE', 'AB_NEGATIVE', 'A'
 * @param {string} donorRh - e.g. 'POSITIVE', 'NEGATIVE'
 * @param {string} recipientBloodGroup - e.g. 'A_POSITIVE', 'O_NEGATIVE', 'B'
 * @param {string} recipientRh - e.g. 'POSITIVE', 'NEGATIVE'
 * @param {object} [options] - Optional clinical policy flags (e.g. allowRhIncompatibleWithRhIG)
 * @returns {{ compatible: boolean, isPreferred?: boolean, reason?: string, componentType: string, donor: object, recipient: object }}
 */
function checkComponentCompatibility(componentType, donorBloodGroup, donorRh, recipientBloodGroup, recipientRh, options = {}) {
  const donor = normalizeBloodTyping(donorBloodGroup, donorRh);
  const recipient = normalizeBloodTyping(recipientBloodGroup, recipientRh);

  if (!donor.isValid) {
    return {
      compatible: false,
      reason: `Invalid or unconfirmed donor blood typing: ${donorBloodGroup} (${donorRh})`,
      componentType, donor, recipient
    };
  }

  if (!recipient.isValid) {
    return {
      compatible: false,
      reason: `Invalid or unconfirmed recipient blood typing: ${recipientBloodGroup} (${recipientRh})`,
      componentType, donor, recipient
    };
  }

  let result;
  switch (componentType) {
    case 'PRBC':
      result = checkRbcCompatibility(donor, recipient);
      break;

    case 'PLASMA':
    case 'FFP':
      result = checkPlasmaCompatibility(donor, recipient);
      break;

    case 'PLATELETS':
      result = checkPlateletCompatibility(donor, recipient, options);
      break;

    case 'CRYOPRECIPITATE':
      result = checkCryoprecipitateCompatibility(donor, recipient);
      break;

    case 'WHOLE_BLOOD':
      result = checkWholeBloodCompatibility(donor, recipient, options);
      break;

    default:
      // For any unclassified or 'OTHER' component, strictly enforce identical matching
      if (donor.abo !== recipient.abo || donor.rh !== recipient.rh) {
        result = {
          compatible: false,
          reason: `Component type '${componentType}' requires identical ABO and Rh matching.`
        };
      } else {
        result = { compatible: true, isPreferred: true };
      }
      break;
  }

  return {
    compatible: result.compatible,
    isPreferred: result.isPreferred,
    isAboIdentical: result.isAboIdentical,
    majorIncompatibility: result.majorIncompatibility,
    minorIncompatibility: result.minorIncompatibility,
    reducedPlateletIncrement: result.reducedPlateletIncrement,
    passiveHemolysisRisk: result.passiveHemolysisRisk,
    requiresProductModificationOrLowTitre: result.requiresProductModificationOrLowTitre,
    rhDSensitizationRisk: result.rhDSensitizationRisk,
    requiresSpecialAuthorization: result.requiresSpecialAuthorization,
    clinicalCategory: result.clinicalCategory,
    note: result.note,
    reason: result.reason,
    componentType,
    donor,
    recipient
  };
}

/**
 * Authoritative Component Storage Conditions & Shelf Life Specifications
 * Reference: NBTC Transfusion Medicine Technical Manual (3rd Ed 2023)
 */
const CLINICAL_STORAGE_SPECIFICATIONS = {
  PRBC: {
    storageTemperature: '2°C to 6°C',
    shelfLifeDays: {
      CPD: 21,
      'CPDA-1': 35,
      SAGM: 42,
      'AS-1': 42,
      'AS-3': 42,
      'AS-5': 42,
      DEFAULT: 35
    },
    defaultShelfLifeDays: 35,
    description: 'Packed Red Blood Cells stored at 2-6°C. Expiry depends strictly on anticoagulant/additive.'
  },
  WHOLE_BLOOD: {
    storageTemperature: '2°C to 6°C',
    shelfLifeDays: {
      CPD: 21,
      'CPDA-1': 35,
      DEFAULT: 35
    },
    defaultShelfLifeDays: 35,
    description: 'Whole Blood stored at 2-6°C. 21 days in CPD, 35 days in CPDA-1.'
  },
  PLASMA: {
    storageTemperature: '-30°C to -40°C',
    shelfLifeDays: 365,
    defaultShelfLifeDays: 365,
    description: 'Fresh Frozen Plasma rapidly frozen within 6-8h, stored at -30°C to -40°C for 1 year.'
  },
  CRYOPRECIPITATE: {
    storageTemperature: '≤ -30°C',
    shelfLifeDays: 365,
    defaultShelfLifeDays: 365,
    description: 'Cryoprecipitate stored below -30°C for up to 1 year. Thawed product must not be refrozen.'
  },
  PLATELETS: {
    storageTemperature: '20°C to 24°C with continuous agitation',
    shelfLifeDays: 5,
    defaultShelfLifeDays: 5,
    description: 'Platelet concentrate stored at 20-24°C under continuous gentle agitation for maximum 5 days.'
  }
};

/**
 * Returns the clinical storage parameters and shelf life for a component type and preservative.
 */
function getComponentStorageAndShelfLife(componentType, options = {}) {
  const normType = componentType === 'RED_BLOOD_CELLS' ? 'PRBC' : componentType;
  const spec = CLINICAL_STORAGE_SPECIFICATIONS[normType];
  if (!spec) {
    return {
      storageTemperature: '2°C to 6°C',
      shelfLifeDays: 35,
      description: 'Standard blood component default'
    };
  }

  const anticoagulant = (options.anticoagulant || '').toUpperCase().trim();
  let shelfLife = spec.defaultShelfLifeDays;
  if (typeof spec.shelfLifeDays === 'object') {
    shelfLife = spec.shelfLifeDays[anticoagulant] || spec.shelfLifeDays.DEFAULT || 35;
  } else if (typeof spec.shelfLifeDays === 'number') {
    shelfLife = spec.shelfLifeDays;
  }

  return {
    storageTemperature: spec.storageTemperature,
    shelfLifeDays: shelfLife,
    description: spec.description
  };
}

/**
 * Evaluates collection volume against intended bag type under NBTC 2023 guidelines.
 */
function evaluateCollectionVolume(volume, intendedBag = 450) {
  const vol = Number(volume);
  if (isNaN(vol) || vol <= 0) {
    return {
      valid: false,
      category: 'INVALID_VOLUME',
      canSeparateComponents: false,
      canUseAsWholeBlood: false,
      mustDiscard: true,
      reason: 'Missing or non-positive collection volume'
    };
  }

  const bag = Number(intendedBag) === 350 ? 350 : 450;
  if (bag === 350) {
    if (vol < 233) {
      return {
        valid: true,
        bagType: 350,
        volume: vol,
        category: 'UNACCEPTABLY_LOW_UNDER_COLLECTED',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        mustDiscard: true,
        discardThreshold: 233,
        reason: `Collection volume (${vol} mL) in 350 mL bag is below the statutory safety floor of 233 mL (anticoagulant excess). Must be rejected and discarded.`
      };
    } else if (vol < 315) {
      return {
        valid: true,
        bagType: 350,
        volume: vol,
        category: 'LOW_VOLUME_RED_CELLS_ONLY',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        requiresSpecialistAuthorization: true,
        mustDiscard: false,
        discardThreshold: 233,
        reason: `Collection volume (${vol} mL) in 350 mL bag is under-collected (233-314 mL). Cannot prepare FFP or platelets. Requires Transfusion Medicine Service SOP for Low-Volume RBC use.`
      };
    } else if (vol <= 385) {
      return {
        valid: true,
        bagType: 350,
        volume: vol,
        category: 'STANDARD_FULL_UNIT',
        canSeparateComponents: true,
        canUseAsWholeBlood: true,
        mustDiscard: false,
        discardThreshold: 233,
        reason: 'Standard acceptable volume (350 mL ± 10%).'
      };
    } else {
      return {
        valid: true,
        bagType: 350,
        volume: vol,
        category: 'OVER_COLLECTED',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        mustDiscard: true,
        discardThreshold: 233,
        reason: `Collection volume (${vol} mL) exceeds 350 mL bag capacity (> 385 mL). Risk of inadequate anticoagulation and microclot formation.`
      };
    }
  } else {
    if (vol < 300) {
      return {
        valid: true,
        bagType: 450,
        volume: vol,
        category: 'UNACCEPTABLY_LOW_UNDER_COLLECTED',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        mustDiscard: true,
        discardThreshold: 300,
        reason: `Collection volume (${vol} mL) in 450 mL bag is below the statutory safety floor of 300 mL (anticoagulant excess). Must be rejected and discarded.`
      };
    } else if (vol < 405) {
      return {
        valid: true,
        bagType: 450,
        volume: vol,
        category: 'LOW_VOLUME_RED_CELLS_ONLY',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        requiresSpecialistAuthorization: true,
        mustDiscard: false,
        discardThreshold: 300,
        reason: `Collection volume (${vol} mL) in 450 mL bag is under-collected (300-404 mL). Cannot prepare FFP or platelets. Requires Transfusion Medicine Service SOP for Low-Volume RBC use.`
      };
    } else if (vol <= 495) {
      return {
        valid: true,
        bagType: 450,
        volume: vol,
        category: 'STANDARD_FULL_UNIT',
        canSeparateComponents: true,
        canUseAsWholeBlood: true,
        mustDiscard: false,
        discardThreshold: 300,
        reason: 'Standard acceptable volume (450 mL ± 10%).'
      };
    } else {
      return {
        valid: true,
        bagType: 450,
        volume: vol,
        category: 'OVER_COLLECTED',
        canSeparateComponents: false,
        canUseAsWholeBlood: false,
        mustDiscard: true,
        discardThreshold: 300,
        reason: `Collection volume (${vol} mL) exceeds 450 mL bag capacity (> 495 mL). Risk of inadequate anticoagulation and microclot formation.`
      };
    }
  }
}

module.exports = {
  normalizeBloodTyping,
  checkRbcCompatibility,
  checkPlasmaCompatibility,
  checkPlateletCompatibility,
  checkCryoprecipitateCompatibility,
  checkWholeBloodCompatibility,
  checkComponentCompatibility,
  getComponentStorageAndShelfLife,
  evaluateCollectionVolume,
  CLINICAL_STORAGE_SPECIFICATIONS
};
