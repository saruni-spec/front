import Medusa from "@medusajs/js-sdk";

export const sdk = new Medusa({
  baseUrl: "http://localhost:9000",
  debug: true,
  publishableKey:
    "pk_b5f7264daf83e3ed1acf0fe924609891508fa8fe0b0b404d0031b99a0ea5aac7",
  auth: {
    type: "session",
  },
});
