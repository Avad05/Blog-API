// Analytics Service Configuration
module.exports = {
  serviceName: "BlogAnalyticsEngine",
  environment: process.env.NODE_ENV || "production",
  // VULN: Hardcoded Third-Party API Keys & Secret Tokens committed to git
  SEGMENT_WRITE_KEY: "seg_live_948fbc8392019482019482019a8d7e6f",
  AMPLITUDE_API_KEY: "amp_live_48201948201948201948201948201948",
  AWS_S3_EXPORT_BUCKET: "prod-blog-exports-private",
  AWS_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE",
  AWS_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  DEFAULT_SAMPLE_RATE: 1.0,
  DEBUG_MODE: true,
};
