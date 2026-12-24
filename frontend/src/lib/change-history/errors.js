function isProjectChangeHistorySchemaMissing(error) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2021" &&
      "message" in error &&
      typeof error.message === "string" &&
      error.message.includes("ProjectChangeLog"),
  );
}

module.exports = {
  isProjectChangeHistorySchemaMissing,
};
