const mlService = require('../services/ml.service');

exports.health = async (req, res) => {
  try {
    const result = await mlService.getHealth();
    if (!result.available) {
      return res.status(503).json({ success: false, message: result.error });
    }
    return res.status(200).json({ success: true, data: result.data });
  } catch (err) {
    return res.status(503).json({ success: false, message: err.message || 'ML service unavailable' });
  }
};

exports.metrics = async (req, res) => {
  try {
    const result = await mlService.getMetrics();
    if (!result.available) {
      return res.status(503).json({ success: false, message: result.error });
    }
    return res.status(200).json({ success: true, data: result.data });
  } catch (err) {
    return res.status(503).json({ success: false, message: err.message || 'ML metrics unavailable' });
  }
};

exports.demandForecast = async (req, res) => {
  const buildFallback = (warning) => {
    const availableUnits = Number(req.body?.available_units ?? 0);
    const fallbackPred = Number(req.body?.previous_day_prediction ?? 0);
    return res.status(200).json({
      success: true,
      fallback: true,
      warning,
      data: {
        predicted_units_required: fallbackPred,
        available_units: availableUnits,
        estimated_shortage: Math.max(0, fallbackPred - availableUnits),
        status: fallbackPred > availableUnits ? 'SHORTAGE_RISK' : 'SUFFICIENT',
      },
    });
  };

  try {
    const result = await mlService.predictDemand(req.body);
    if (!result.available) {
      return buildFallback(result.error);
    }
    return res.status(200).json({ success: true, fallback: false, data: result.data });
  } catch (err) {
    return buildFallback(err.message || 'ML demand forecast unavailable');
  }
};

exports.donorAvailability = async (req, res) => {
  try {
    const result = await mlService.predictDonorAvailability(req.body);
    if (!result.available) {
      return res.status(503).json({ success: false, fallback: true, message: result.error });
    }
    return res.status(200).json({ success: true, fallback: false, data: result.data });
  } catch (err) {
    return res.status(503).json({
      success: false,
      fallback: true,
      message: err.message || 'Donor availability model unavailable',
    });
  }
};

exports.rankDonors = async (req, res) => {
  try {
    const result = await mlService.rankDonors(req.body);
    if (!result.available) {
      return res.status(503).json({ success: false, fallback: true, message: result.error });
    }
    return res.status(200).json({ success: true, fallback: false, data: result.data });
  } catch (err) {
    return res.status(503).json({
      success: false,
      fallback: true,
      message: err.message || 'Donor ranking model unavailable',
    });
  }
};