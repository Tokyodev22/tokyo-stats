import fs from "fs";
import { REST, Routes } from "discord.js";

const config = JSON.parse(fs.readFileSync("./config.json", "utf8"));

const commands = [
  {
    name: "entrada",
    description: "Registrar entrada al trabajo"
  },
  {
    name: "salida",
    description: "Registrar salida del trabajo"
  },
  {
    name: "cerrarfichaje",
    description: "Cierra el fichaje de un usuario (solo admins)",
    options: [
      {
        name: "usuario",
        description: "Usuario a cerrar",
        type: 6,
        required: true
      }
    ]
  },
  {
    name: "fichaje",
    description: "Suma o resta minutos a un usuario (solo admins)",
    options: [
      {
        name: "accion",
        description: "Acción a realizar",
        type: 3,
        required: true,
        choices: [
          { name: "sumar", value: "sumar" },
          { name: "restar", value: "restar" }
        ]
      },
      {
        name: "cantidad",
        description: "Cantidad de minutos",
        type: 4,
        required: true
      },
      {
        name: "usuario",
        description: "Usuario a modificar",
        type: 6,
        required: true
      }
    ]
  },
  {
    name: "factura",
    description: "Registrar una factura",
    options: [
      {
        name: "monto",
        description: "Monto de la factura",
        type: 10,
        required: true
      }
    ]
  },
  {
    name: "porcentaje",
    description: "Cambiar el porcentaje global de ganancia (solo admins)",
    options: [
      {
        name: "valor",
        description: "Nuevo porcentaje",
        type: 4,
        required: true
      }
    ]
  },
  {
    name: "acumulado",
    description: "Muestra tu acumulado total"
  },
  {
    name: "verhoras",
    description: "Muestra tus horas totales"
  },
  {
    name: "verfichajes",
    description: "Muestra fichajes activos"
  },
  {
    name: "reiniciarfichajesglobal",
    description: "Reinicia fichajes globalmente (solo admins)"
  },
  {
    name: "reiniciarglobal",
    description: "Reinicia todo globalmente (solo admins)"
  },
  {
    name: "rankinggeneral",
    description: "Muestra el ranking de usuarios por horas y facturas"
  },
  {
    name: "comandos",
    description: "Muestra la lista de comandos disponibles"
  }
];

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    console.log("Registrando comandos...");
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands }
    );
    console.log("✅ Comandos registrados correctamente.");
  } catch (error) {
    console.error("❌ Error registrando comandos:", error);
  }
})();
