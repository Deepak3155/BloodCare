const user = require('./user.constants');
const blood = require('./blood.constants');
const donation = require('./donation.constants');
const inventory = require('./inventory.constants');
const request = require('./request.constants');
const payment = require('./payment.constants');
const notification = require('./notification.constants');

module.exports = {
  ...user,
  ...blood,
  ...donation,
  ...inventory,
  ...request,
  ...payment,
  ...notification
};