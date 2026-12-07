import next from "eslint-config-next";

const config = [
  ...next,
  { ignores: ["out/**", ".next/**", "public/**", "scripts/**"] },
];

export default config;
