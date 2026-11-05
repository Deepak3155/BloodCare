const mongoose = require('mongoose');
const { Sequence } = require('../models');

exports.generateCode = async (prefix, sequenceId, padLength = 6, session = null) => {
  const options = { new: true, upsert: true };
  if (session) options.session = session;

  const seqDoc = await Sequence.findByIdAndUpdate(
    sequenceId,
    { $inc: { sequence_value: 1 } },
    options
  );

  const year = new Date().getFullYear();
  const sequenceStr = seqDoc.sequence_value.toString().padStart(padLength, '0');
  
  return `${prefix}-${year}-${sequenceStr}`;
};
