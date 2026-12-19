// Regras de dependencia: G4, G6, G7, G8 e G9. Os nomes das regras comecam com o ID.
module.exports = {
  forbidden: [
    {
      name: "G4-http-sem-prisma-nem-repositorio",
      severity: "error",
      comment: "A camada HTTP nao fala com o banco nem com repositorios.",
      from: { path: "^api/src/http/" },
      to: { path: ["^(api/)?node_modules/(@types/)?prisma", "^(api/)?node_modules/@prisma/", "^api/src/repositories/"] },
    },
    {
      name: "G6-servico-sem-express-nem-http",
      severity: "error",
      comment: "Servicos nao conhecem Express, multer nem a camada HTTP (inclusive imports de tipo).",
      from: { path: "^api/src/services/" },
      to: { path: ["^(api/)?node_modules/(@types/)?express", "^(api/)?node_modules/(@types/)?multer", "^api/src/http/"] },
    },
    {
      name: "G7-openai-so-em-integrations",
      severity: "error",
      comment: "O pacote openai so e importado em api/src/integrations/.",
      from: { pathNot: "^api/src/integrations/" },
      to: { path: "^(api/)?node_modules/openai/" },
    },
    {
      name: "G8-web-sem-api",
      severity: "error",
      comment: "O front nao importa nada de api/.",
      from: { path: "^web/" },
      to: { path: "^api/" },
    },
    {
      name: "G9-sem-ciclo",
      severity: "error",
      comment: "Nenhum import circular em api/src nem em web/src.",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
    enhancedResolveOptions: { extensions: [".ts", ".tsx", ".js", ".mjs", ".json"] },
  },
};
