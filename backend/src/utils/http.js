class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}
const fail = (status, message, errors) => {
  throw new HttpError(status, message, errors);
};
/** Ambil parameter id yang harus bilangan bulat positif. */
const toId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) fail(404, 'Data tidak ditemukan');
  return id;
};
module.exports = { HttpError, fail, toId };
