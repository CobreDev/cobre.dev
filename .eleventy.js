// Wikiportfolio site configuration.
// You can add your own Eleventy configuration below the plugin line.
const wikiportfolio = require("./wikiportfolio/plugin");

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(wikiportfolio);

  return {
    dir: {
      input: "content",
      includes: "../wikiportfolio/includes",
      layouts: "../wikiportfolio/layouts",
      data: "_data",
      output: "_site",
    },
    markdownTemplateEngine: "liquid",
    htmlTemplateEngine: "liquid",
  };
};
