// Regras do CLAUDE.md: Conventional Commits, título até 100 caracteres e sempre com corpo
// (o que mudou, por quê e o que fica de fora). Testado em packages/domain/test/commit-message.test.ts.
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "header-max-length": [2, "always", 100],
    "body-empty": [2, "never"],
  },
};
