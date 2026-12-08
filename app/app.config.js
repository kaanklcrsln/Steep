// GitHub Pages alt yolu (/Steep) yalnızca derlemede verilir; yerel geliştirme etkilenmez.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL || undefined },
});
