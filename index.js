import fs from "fs";
import { Client, GatewayIntentBits, EmbedBuilder } from "discord.js";
import { loadDB, saveDB } from "./db.js";
const config = JSON.parse(fs.readFileSync("./config.json", "utf8"));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

function hasRole(member, roleId) {
  return member.roles.cache.has(roleId);
}

function formatFecha(ts) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(ts));
}

function formatMinutes(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function formatDuracion(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}h ${m}m ${s}s`;
}

async function sendLog(guild, embed) {
  try {
    const ch = guild.channels.cache.find(c => c.name === config.logChannelName);
    if (ch) await ch.send({ embeds: [embed] });
  } catch (e) {
    console.log("No se pudo enviar log:", e.message);
  }
}

client.once("ready", () => {
  console.log(`✅ TokyoStats iniciado como ${client.user.tag}`);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const db = loadDB();
  const { commandName } = interaction;
  const member = interaction.member;
  const guild = interaction.guild;

  function ensureUser(userId) {
    if (!db.users[userId]) {
      db.users[userId] = {
        minutes: 0,
        active: false,
        entry: null,
        invoices: 0,
        earned: 0
      };
    }
  }

  // /entrada
  if (commandName === "entrada") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const uid = interaction.user.id;
    ensureUser(uid);
    const u = db.users[uid];
    if (u.active) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xffaa00).setDescription("⚠️ Ya tenés un fichaje activo.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    u.active = true;
    u.entry = Date.now();
    saveDB(db);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x2ecc71)
      .setTitle("✅ Entrada registrada")
      .setDescription(`🧑 Usuario: <@${uid}>
🕒 Inicio: **${formatFecha(u.entry)}**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Entrada" });
    await sendLog(guild, log);
    return;
  }

  // /salida
  if (commandName === "salida") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const uid = interaction.user.id;
    ensureUser(uid);
    const u = db.users[uid];
    if (!u.active || !u.entry) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xffaa00).setDescription("⚠️ No tenés un fichaje activo.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const fin = Date.now();
    const diffMs = fin - u.entry;
    const diffMin = Math.floor(diffMs / 60000);
    u.minutes += diffMin;
    u.active = false;
    u.entry = null;
    saveDB(db);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x2ecc71)
      .setTitle("✅ Salida registrada")
      .setDescription(`🧑 Usuario: <@${uid}>
🕒 Fin: **${formatFecha(fin)}**
⏱️ Tiempo trabajado: **${formatDuracion(diffMs)}**
📦 Total acumulado: **${formatMinutes(u.minutes)}**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Salida" });
    await sendLog(guild, log);
    return;
  }

  // /cerrarfichaje
  if (commandName === "cerrarfichaje") {
    if (!hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ Solo admins.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const user = interaction.options.getUser("usuario");
    ensureUser(user.id);
    const u = db.users[user.id];
    if (!u.active || !u.entry) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xffaa00).setDescription("⚠️ Ese usuario no tiene fichaje activo.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const fin = Date.now();
    const diffMs = fin - u.entry;
    const diffMin = Math.floor(diffMs / 60000);
    u.minutes += diffMin;
    u.active = false;
    u.entry = null;
    saveDB(db);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x2ecc71)
      .setTitle("✅ Fichaje cerrado por admin")
      .setDescription(`🧑 Usuario: <@${user.id}>
🕒 Fin: **${formatFecha(fin)}**
⏱️ Tiempo sumado: **${formatDuracion(diffMs)}**
📦 Total: **${formatMinutes(u.minutes)}**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Cerrado admin" });
    await sendLog(guild, log);
    return;
  }

  // /fichaje (sumar/restar minutos)
  if (commandName === "fichaje") {
    if (!hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ Solo admins.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const accion = interaction.options.getString("accion");
    const cantidad = interaction.options.getInteger("cantidad");
    const user = interaction.options.getUser("usuario");
    ensureUser(user.id);
    const u = db.users[user.id];
    if (accion === "sumar") {
      u.minutes += cantidad;
    } else {
      u.minutes -= cantidad;
      if (u.minutes < 0) u.minutes = 0;
    }
    saveDB(db);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0xffaa00)
      .setTitle("⚙️ Ajuste de fichaje")
      .setDescription(`🧑 Usuario: <@${user.id}>
🔧 Acción: **${accion} ${cantidad}m**
📦 Nuevo total: **${formatMinutes(u.minutes)}**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Ajuste admin" });
    await sendLog(guild, log);
    return;
  }

  // /factura
  if (commandName === "factura") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const monto = interaction.options.getNumber("monto");
    const uid = interaction.user.id;
    ensureUser(uid);
    const u = db.users[uid];
    const pct = db.settings.percentage ?? 30;
    const ganancia = Math.floor(monto * (pct / 100));
    u.invoices += monto;
    u.earned += ganancia;
    saveDB(db);

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x2ecc71)
      .setTitle("🧾 Factura registrada")
      .setDescription(`🧑 Usuario: <@${uid}>
💸 Monto: **$${monto.toLocaleString("es-AR")}**
📊 Porcentaje: **${pct}%**
✅ Ganancia para vos: **$${ganancia.toLocaleString("es-AR")}**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Factura" });
    await sendLog(guild, log);
    return;
  }

  // /porcentaje
  if (commandName === "porcentaje") {
    if (!hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ Solo admins.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const val = interaction.options.getInteger("valor");
    db.settings.percentage = val;
    saveDB(db);
    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0xffaa00)
      .setTitle("🟡 Porcentaje actualizado")
      .setDescription(`Nuevo porcentaje global: **${val}%**`);
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Cambio porcentaje" });
    await sendLog(guild, log);
    return;
  }

  // /acumulado
  if (commandName === "acumulado") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const uid = interaction.user.id;
    ensureUser(uid);
    const u = db.users[uid];
    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x2ecc71)
      .setTitle("📦 Tu acumulado")
      .setDescription(`⏱️ Tiempo: **${formatMinutes(u.minutes)}**
🧾 Facturado: **$${(u.invoices||0).toLocaleString("es-AR")}**
💸 Ganado: **$${(u.earned||0).toLocaleString("es-AR")}**`);
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  // /verhoras
  if (commandName === "verhoras") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const uid = interaction.user.id;
    ensureUser(uid);
    const u = db.users[uid];
    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x3498db)
      .setTitle("🕒 Tus horas")
      .setDescription(`📦 Total: **${formatMinutes(u.minutes)}**`);
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  // /verfichajes
  if (commandName === "verfichajes") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const activos = Object.entries(db.users).filter(([_, data]) => data.active);
    const desc = activos.length
      ? activos.map(([id, data]) => `• <@${id}> — desde **${formatFecha(data.entry)}**`).join("\n")
      : "No hay fichajes activos.";
    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x3498db)
      .setTitle("📄 Fichajes activos")
      .setDescription(desc);
    await interaction.reply({ embeds: [embed] });
    return;
  }

  // /reiniciarfichajesglobal
  if (commandName === "reiniciarfichajesglobal") {
    if (!hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ Solo admins.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    for (const uid of Object.keys(db.users)) {
      db.users[uid].minutes = 0;
      db.users[uid].active = false;
      db.users[uid].entry = null;
    }
    saveDB(db);
    const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xffaa00).setTitle("🧨 Fichajes reiniciados").setDescription("Todos los fichajes fueron reiniciados.");
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Reinicio fichajes" });
    await sendLog(guild, log);
    return;
  }

  // /reiniciarglobal
  if (commandName === "reiniciarglobal") {
    if (!hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ Solo admins.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    for (const uid of Object.keys(db.users)) {
      db.users[uid].minutes = 0;
      db.users[uid].active = false;
      db.users[uid].entry = null;
      db.users[uid].invoices = 0;
      db.users[uid].earned = 0;
    }
    saveDB(db);
    const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setTitle("🧨 Reinicio total").setDescription("Todos los fichajes y facturas fueron reiniciados.");
    await interaction.reply({ embeds: [embed] });

    const log = EmbedBuilder.from(embed).setFooter({ text: "LOG • Reinicio total" });
    await sendLog(guild, log);
    return;
  }

  // /rankinggeneral
  if (commandName === "rankinggeneral") {
    if (!hasRole(member, config.userRoleId) && !hasRole(member, config.adminRoleId)) {
      const embed = new EmbedBuilder().setAuthor({ name: "TokyoStats" }).setColor(0xff0000).setDescription("❌ No tenés permiso.");
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    const entries = Object.entries(db.users);
    const topHoras = entries.sort((a,b) => (b[1].minutes||0) - (a[1].minutes||0)).slice(0,10);
    const topFact = entries.sort((a,b) => (b[1].invoices||0) - (a[1].invoices||0)).slice(0,10);

    const horasTxt = topHoras.length ? topHoras.map((e,i)=>`${i+1}. <@${e[0]}> — ${formatMinutes(e[1].minutes||0)}`).join("\n") : "Sin datos.";
    const factTxt = topFact.length ? topFact.map((e,i)=>`${i+1}. <@${e[0]}> — $${(e[1].invoices||0).toLocaleString("es-AR")}`).join("\n") : "Sin datos.";

    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0xf1c40f)
      .setTitle("🏆 Ranking General")
      .addFields(
        { name: "🕒 Top Horas", value: horasTxt },
        { name: "💸 Top Facturas", value: factTxt }
      );
    await interaction.reply({ embeds: [embed] });
    return;
  }

  // /comandos
  if (commandName === "comandos") {
    const embed = new EmbedBuilder()
      .setAuthor({ name: "TokyoStats" })
      .setColor(0x3498db)
      .setTitle("📘 Comandos de TokyoStats")
      .setDescription("Lista de comandos disponibles:")
      .addFields(
        { name: "/entrada", value: "Registrar entrada ✅", inline: true },
        { name: "/salida", value: "Registrar salida ✅", inline: true },
        { name: "/cerrarfichaje", value: "Cerrar fichaje de un usuario ❗ (admin)", inline: true },
        { name: "/fichaje", value: "Sumar/restar minutos ⚙️ (admin)", inline: true },
        { name: "/verhoras", value: "Ver tus horas 🕒", inline: true },
        { name: "/factura", value: "Registrar factura 🧾", inline: true },
        { name: "/porcentaje", value: "Cambiar porcentaje 🟡 (admin)", inline: true },
        { name: "/acumulado", value: "Ver horas + facturas 📦", inline: true },
        { name: "/verfichajes", value: "Ver fichajes activos 📄", inline: true },
        { name: "/rankinggeneral", value: "Ranking 🏆", inline: true },
        { name: "/reiniciarfichajesglobal", value: "Reinicia fichajes 🧨 (admin)", inline: true },
        { name: "/reiniciarglobal", value: "Reinicia todo 🧨 (admin)", inline: true }
      );
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

});

client.login(config.token);
