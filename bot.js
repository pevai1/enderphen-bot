const { Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits, ChannelType, SlashCommandBuilder, REST, Routes } = require('discord.js');

// ============================================================
// CONFIG — sesuaikan dengan server lo
// ============================================================
const CONFIG = {
  TOKEN: process.env.DISCORD_TOKEN || 'GANTI_TOKEN_DISINI',
  CLIENT_ID: process.env.CLIENT_ID || '1479189388201033738',
  GUILD_ID: process.env.GUILD_ID || '1478468721659088979',

  // Channel IDs
  CHANNELS: {
    TICKET_CATEGORY: '1479185244879065381',
    LOG_CHANNEL: '1479194919552942232',
    SELLER_APPLY: '1479194823813627965',
    STOCK_LIST: '1478468722367660142',
  },

  // Role IDs
  ROLES: {
    SELLER: '1479194226339348632',
    BUYER: '',
    ADMIN: '1478468721776394245',
    MOD: '1478468721776394245',
  },

  // Anti-spam settings
  ANTI_SPAM: {
    MAX_MESSAGES: 5,       // max pesan dalam TIME_WINDOW
    TIME_WINDOW: 5000,     // 5 detik
    MUTE_DURATION: 10 * 60 * 1000, // 10 menit
  }
};

// ============================================================
// INISIALISASI CLIENT
// ============================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
});

// ============================================================
// DATABASE SEMENTARA (pakai Map — upgrade ke JSON/DB kalau mau persist)
// ============================================================
const db = {
  reputation: new Map(),     // userId -> { rep, totalTx }
  sellers: new Set(),        // userId yang sudah verified seller
  tickets: new Map(),        // channelId -> { buyerId, sellerId, status }
  stocks: new Map(),         // sellerId -> [{ item, harga, stok }]
  spamTracker: new Map(),    // userId -> { count, firstMsg }
  mutedUsers: new Set(),
};

// ============================================================
// SLASH COMMANDS DEFINITION
// ============================================================
const commands = [
  // TICKET
  new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Buka ticket order ke seller')
    .addUserOption(opt => opt.setName('seller').setDescription('Tag seller yang mau lo order').setRequired(true))
    .addStringOption(opt => opt.setName('item').setDescription('Item yang mau dibeli').setRequired(true)),

  // REPUTASI
  new SlashCommandBuilder()
    .setName('rep')
    .setDescription('Kasih reputasi ke seller/buyer')
    .addUserOption(opt => opt.setName('user').setDescription('User yang mau dikasih rep').setRequired(true))
    .addStringOption(opt => opt.setName('type').setDescription('Tipe rep').setRequired(true)
      .addChoices({ name: '👍 Positif', value: 'pos' }, { name: '👎 Negatif', value: 'neg' }))
    .addStringOption(opt => opt.setName('komentar').setDescription('Komentar (opsional)').setRequired(false)),

  // CEK REP
  new SlashCommandBuilder()
    .setName('cekrep')
    .setDescription('Cek reputasi user')
    .addUserOption(opt => opt.setName('user').setDescription('User yang mau dicek').setRequired(false)),

  // APPLY SELLER
  new SlashCommandBuilder()
    .setName('applyseller')
    .setDescription('Daftar jadi seller di server ini'),

  // STOK
  new SlashCommandBuilder()
    .setName('stok')
    .setDescription('Kelola stok jualan lo')
    .addSubcommand(sub => sub.setName('tambah').setDescription('Tambah item ke stok')
      .addStringOption(opt => opt.setName('item').setDescription('Nama item').setRequired(true))
      .addStringOption(opt => opt.setName('harga').setDescription('Harga item').setRequired(true))
      .addIntegerOption(opt => opt.setName('jumlah').setDescription('Jumlah stok').setRequired(true)))
    .addSubcommand(sub => sub.setName('hapus').setDescription('Hapus item dari stok')
      .addStringOption(opt => opt.setName('item').setDescription('Nama item').setRequired(true)))
    .addSubcommand(sub => sub.setName('lihat').setDescription('Lihat stok lo')),

  // SETUP PANEL (Admin only)
  new SlashCommandBuilder()
    .setName('setup')
    .setDescription('[ADMIN] Setup panel bot di channel ini')
    .addStringOption(opt => opt.setName('panel').setDescription('Panel apa').setRequired(true)
      .addChoices(
        { name: 'Ticket Order', value: 'ticket' },
        { name: 'Apply Seller', value: 'seller' },
        { name: 'List Stok', value: 'stock' },
      ))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
];

// ============================================================
// REGISTER SLASH COMMANDS
// ============================================================
async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);
  try {
    console.log('🔄 Registering slash commands...');
    await rest.put(Routes.applicationGuildCommands(CONFIG.CLIENT_ID, CONFIG.GUILD_ID), { body: commands.map(c => c.toJSON()) });
    console.log('✅ Slash commands registered!');
  } catch (err) {
    console.error('❌ Gagal register commands:', err);
  }
}

// ============================================================
// HELPER: LOG AKTIVITAS
// ============================================================
async function sendLog(guild, embed) {
  try {
    const ch = guild.channels.cache.get(CONFIG.CHANNELS.LOG_CHANNEL);
    if (ch) ch.send({ embeds: [embed] });
  } catch (_) {}
}

// ============================================================
// EVENT: READY
// ============================================================
client.once('ready', async () => {
  console.log(`✅ Bot online: ${client.user.tag}`);
  await registerCommands();
  client.user.setActivity('🛒 Enderphen Marketplace', { type: 3 }); // Watching
});

// ============================================================
// ANTI-SPAM
// ============================================================
client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (db.mutedUsers.has(message.author.id)) {
    try { await message.delete(); } catch (_) {}
    return;
  }

  const now = Date.now();
  const userId = message.author.id;
  const tracker = db.spamTracker.get(userId) || { count: 0, firstMsg: now };

  if (now - tracker.firstMsg > CONFIG.ANTI_SPAM.TIME_WINDOW) {
    db.spamTracker.set(userId, { count: 1, firstMsg: now });
    return;
  }

  tracker.count++;
  db.spamTracker.set(userId, tracker);

  if (tracker.count >= CONFIG.ANTI_SPAM.MAX_MESSAGES) {
    db.mutedUsers.add(userId);
    db.spamTracker.delete(userId);

    try {
      const member = await message.guild.members.fetch(userId);
      await member.timeout(CONFIG.ANTI_SPAM.MUTE_DURATION, 'Auto-mute: spam terdeteksi');

      const embed = new EmbedBuilder()
        .setColor(0xFF4444)
        .setTitle('🛡️ Anti-Spam Aktif')
        .setDescription(`<@${userId}> di-mute selama **10 menit** karena spam.`)
        .setTimestamp();

      message.channel.send({ embeds: [embed] });
      sendLog(message.guild, embed);
    } catch (err) {
      console.error('Gagal mute user:', err);
    }

    setTimeout(() => db.mutedUsers.delete(userId), CONFIG.ANTI_SPAM.MUTE_DURATION);
  }
});

// ============================================================
// SLASH COMMAND HANDLER
// ============================================================
client.on('interactionCreate', async (interaction) => {
  // ── SLASH COMMANDS ──
  if (interaction.isChatInputCommand()) {
    const { commandName } = interaction;

    // ── /ticket ──
    if (commandName === 'ticket') {
      const seller = interaction.options.getUser('seller');
      const item = interaction.options.getString('item');
      const buyer = interaction.user;

      if (seller.id === buyer.id) return interaction.reply({ content: '❌ Ga bisa order ke diri sendiri!', ephemeral: true });
      if (!db.sellers.has(seller.id)) return interaction.reply({ content: '❌ User itu bukan verified seller!', ephemeral: true });

      await interaction.deferReply({ ephemeral: true });

      const guild = interaction.guild;
      const category = guild.channels.cache.get(CONFIG.CHANNELS.TICKET_CATEGORY);

      const ticketChannel = await guild.channels.create({
        name: `ticket-${buyer.username}-${Date.now().toString().slice(-4)}`,
        type: ChannelType.GuildText,
        parent: category?.id,
        permissionOverwrites: [
          { id: guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
          { id: buyer.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
          { id: seller.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
          { id: CONFIG.ROLES.ADMIN, allow: [PermissionFlagsBits.ViewChannel] },
        ],
      });

      db.tickets.set(ticketChannel.id, { buyerId: buyer.id, sellerId: seller.id, item, status: 'open' });

      const embed = new EmbedBuilder()
        .setColor(0x00C853)
        .setTitle('🎫 Ticket Order Dibuka')
        .addFields(
          { name: '👤 Buyer', value: `<@${buyer.id}>`, inline: true },
          { name: '🏪 Seller', value: `<@${seller.id}>`, inline: true },
          { name: '🛒 Item', value: item, inline: false },
          { name: '📌 Status', value: '🟢 Open', inline: true },
        )
        .setFooter({ text: 'Gunakan tombol di bawah untuk kelola ticket' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ticket_selesai_${ticketChannel.id}`).setLabel('✅ Selesai').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`ticket_cancel_${ticketChannel.id}`).setLabel('❌ Cancel').setStyle(ButtonStyle.Danger),
      );

      await ticketChannel.send({ content: `<@${buyer.id}> <@${seller.id}>`, embeds: [embed], components: [row] });
      await interaction.editReply({ content: `✅ Ticket dibuka: ${ticketChannel}` });

      sendLog(guild, new EmbedBuilder().setColor(0x00C853).setTitle('📋 Ticket Baru').setDescription(`Buyer: <@${buyer.id}>\nSeller: <@${seller.id}>\nItem: ${item}`).setTimestamp());
    }

    // ── /rep ──
    else if (commandName === 'rep') {
      const target = interaction.options.getUser('user');
      const type = interaction.options.getString('type');
      const komentar = interaction.options.getString('komentar') || '-';

      if (target.id === interaction.user.id) return interaction.reply({ content: '❌ Ga bisa kasih rep ke diri sendiri!', ephemeral: true });

      const current = db.reputation.get(target.id) || { pos: 0, neg: 0, total: 0 };
      if (type === 'pos') current.pos++;
      else current.neg++;
      current.total++;
      db.reputation.set(target.id, current);

      const embed = new EmbedBuilder()
        .setColor(type === 'pos' ? 0x00C853 : 0xFF4444)
        .setTitle(`${type === 'pos' ? '👍' : '👎'} Reputasi Diberikan`)
        .addFields(
          { name: 'Dari', value: `<@${interaction.user.id}>`, inline: true },
          { name: 'Ke', value: `<@${target.id}>`, inline: true },
          { name: 'Komentar', value: komentar },
          { name: 'Total Rep', value: `👍 ${current.pos} | 👎 ${current.neg}`, inline: true },
        )
        .setTimestamp();

      interaction.reply({ embeds: [embed] });
      sendLog(interaction.guild, embed);
    }

    // ── /cekrep ──
    else if (commandName === 'cekrep') {
      const target = interaction.options.getUser('user') || interaction.user;
      const rep = db.reputation.get(target.id) || { pos: 0, neg: 0, total: 0 };
      const isSeller = db.sellers.has(target.id);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`⭐ Reputasi ${target.username}`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: '👍 Positif', value: `${rep.pos}`, inline: true },
          { name: '👎 Negatif', value: `${rep.neg}`, inline: true },
          { name: '📊 Total Transaksi', value: `${rep.total}`, inline: true },
          { name: '🏪 Status', value: isSeller ? '✅ Verified Seller' : '👤 Buyer', inline: true },
        )
        .setTimestamp();

      interaction.reply({ embeds: [embed] });
    }

    // ── /applyseller ──
    else if (commandName === 'applyseller') {
      if (db.sellers.has(interaction.user.id)) return interaction.reply({ content: '✅ Lo udah jadi verified seller!', ephemeral: true });

      const modal = new ModalBuilder()
        .setCustomId('modal_applyseller')
        .setTitle('📝 Apply Verified Seller');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('nama_toko').setLabel('Nama Toko / Brand lo').setStyle(TextInputStyle.Short).setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('jualan').setLabel('Apa yang lo jual? (item/akun Roblox)').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('pengalaman').setLabel('Pengalaman jualan lo (bukti, lama jualan, dll)').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ),
      );

      await interaction.showModal(modal);
    }

    // ── /stok ──
    else if (commandName === 'stok') {
      if (!db.sellers.has(interaction.user.id)) return interaction.reply({ content: '❌ Lo belum jadi verified seller!', ephemeral: true });

      const sub = interaction.options.getSubcommand();
      const userId = interaction.user.id;
      const stocks = db.stocks.get(userId) || [];

      if (sub === 'tambah') {
        const item = interaction.options.getString('item');
        const harga = interaction.options.getString('harga');
        const jumlah = interaction.options.getInteger('jumlah');
        const idx = stocks.findIndex(s => s.item.toLowerCase() === item.toLowerCase());

        if (idx >= 0) stocks[idx] = { item, harga, jumlah };
        else stocks.push({ item, harga, jumlah });
        db.stocks.set(userId, stocks);

        interaction.reply({ content: `✅ Stok **${item}** berhasil ditambah! (${jumlah}x @ ${harga})`, ephemeral: true });
        updateStockChannel(interaction.guild);
      }

      else if (sub === 'hapus') {
        const item = interaction.options.getString('item');
        const filtered = stocks.filter(s => s.item.toLowerCase() !== item.toLowerCase());
        db.stocks.set(userId, filtered);
        interaction.reply({ content: `🗑️ Stok **${item}** dihapus.`, ephemeral: true });
        updateStockChannel(interaction.guild);
      }

      else if (sub === 'lihat') {
        if (!stocks.length) return interaction.reply({ content: '📭 Stok lo kosong.', ephemeral: true });
        const list = stocks.map(s => `• **${s.item}** — ${s.harga} (${s.jumlah}x)`).join('\n');
        interaction.reply({ content: `📦 **Stok lo:**\n${list}`, ephemeral: true });
      }
    }

    // ── /setup ──
    else if (commandName === 'setup') {
      const panel = interaction.options.getString('panel');
      await interaction.deferReply({ ephemeral: true });

      if (panel === 'ticket') {
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle('🎫 Order Sekarang!')
          .setDescription('Klik tombol di bawah untuk membuka ticket order ke seller.\nPastikan seller yang lo tuju sudah **verified** ✅')
          .setFooter({ text: 'Enderphen Marketplace Bot' });

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('open_ticket_prompt').setLabel('🛒 Buka Ticket Order').setStyle(ButtonStyle.Primary)
        );

        await interaction.channel.send({ embeds: [embed], components: [row] });
        interaction.editReply({ content: '✅ Panel ticket dipasang!' });
      }

      else if (panel === 'seller') {
        const embed = new EmbedBuilder()
          .setColor(0xFF9800)
          .setTitle('✅ Daftar Jadi Seller')
          .setDescription('Ingin berjualan di server ini?\nKlik tombol di bawah untuk mengisi form pendaftaran seller.\n\n⚠️ Pastikan lo memiliki item/akun Roblox yang valid untuk dijual.')
          .setFooter({ text: 'Enderphen Marketplace Bot' });

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('btn_applyseller').setLabel('📝 Apply Seller').setStyle(ButtonStyle.Success)
        );

        await interaction.channel.send({ embeds: [embed], components: [row] });
        interaction.editReply({ content: '✅ Panel apply seller dipasang!' });
      }

      else if (panel === 'stock') {
        await updateStockChannel(interaction.guild, interaction.channel);
        interaction.editReply({ content: '✅ Panel list stok dipasang!' });
      }
    }
  }

  // ── BUTTON INTERACTIONS ──
  else if (interaction.isButton()) {
    const { customId } = interaction;

    // Ticket selesai
    if (customId.startsWith('ticket_selesai_')) {
      const channelId = customId.replace('ticket_selesai_', '');
      const ticket = db.tickets.get(channelId);
      if (!ticket) return interaction.reply({ content: '❌ Ticket tidak ditemukan.', ephemeral: true });

      // Auto +rep ke seller
      const rep = db.reputation.get(ticket.sellerId) || { pos: 0, neg: 0, total: 0 };
      rep.pos++; rep.total++;
      db.reputation.set(ticket.sellerId, rep);
      ticket.status = 'selesai';

      const embed = new EmbedBuilder()
        .setColor(0x00C853)
        .setTitle('✅ Transaksi Selesai!')
        .setDescription(`Ticket ini akan ditutup.\nRep otomatis +1 diberikan ke <@${ticket.sellerId}>`)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
      sendLog(interaction.guild, embed);
      setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
    }

    // Ticket cancel
    else if (customId.startsWith('ticket_cancel_')) {
      const embed = new EmbedBuilder()
        .setColor(0xFF4444)
        .setTitle('❌ Ticket Dibatalkan')
        .setDescription('Ticket ini dibatalkan dan akan ditutup dalam 5 detik.')
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
      sendLog(interaction.guild, embed);
      setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
    }

    // Open ticket prompt button
    else if (customId === 'open_ticket_prompt') {
      interaction.reply({ content: '✅ Gunakan perintah `/ticket @seller nama_item` untuk membuka ticket!', ephemeral: true });
    }

    // Apply seller button
    else if (customId === 'btn_applyseller') {
      if (db.sellers.has(interaction.user.id)) return interaction.reply({ content: '✅ Lo udah jadi verified seller!', ephemeral: true });

      const modal = new ModalBuilder()
        .setCustomId('modal_applyseller')
        .setTitle('📝 Apply Verified Seller');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('nama_toko').setLabel('Nama Toko / Brand lo').setStyle(TextInputStyle.Short).setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('jualan').setLabel('Item/Akun Roblox yang lo jual').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('pengalaman').setLabel('Pengalaman jualan (bukti/lama)').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ),
      );

      await interaction.showModal(modal);
    }

    // Admin approve/reject seller
    else if (customId.startsWith('approve_seller_')) {
      const userId = customId.replace('approve_seller_', '');
      db.sellers.add(userId);

      try {
        const guild = interaction.guild;
        const member = await guild.members.fetch(userId);
        const sellerRole = guild.roles.cache.get(CONFIG.ROLES.SELLER);
        if (sellerRole) await member.roles.add(sellerRole);

        const embed = new EmbedBuilder()
          .setColor(0x00C853)
          .setTitle('✅ Seller Disetujui')
          .setDescription(`<@${userId}> sekarang adalah **Verified Seller**!`)
          .setTimestamp();

        await interaction.update({ embeds: [interaction.message.embeds[0]], components: [] });
        await interaction.followUp({ embeds: [embed] });
        sendLog(guild, embed);

        // DM user
        try {
          const user = await client.users.fetch(userId);
          user.send(`✅ Selamat! Apply seller lo di **${guild.name}** telah **disetujui**! Lo sekarang bisa berjualan.`);
        } catch (_) {}
      } catch (err) {
        interaction.reply({ content: '❌ Error: ' + err.message, ephemeral: true });
      }
    }

    else if (customId.startsWith('reject_seller_')) {
      const userId = customId.replace('reject_seller_', '');

      const embed = new EmbedBuilder()
        .setColor(0xFF4444)
        .setTitle('❌ Seller Ditolak')
        .setDescription(`Apply dari <@${userId}> **ditolak**.`)
        .setTimestamp();

      await interaction.update({ embeds: [interaction.message.embeds[0]], components: [] });
      await interaction.followUp({ embeds: [embed] });

      try {
        const user = await client.users.fetch(userId);
        user.send(`❌ Maaf, apply seller lo di **${interaction.guild.name}** **ditolak**. Coba lagi nanti.`);
      } catch (_) {}
    }
  }

  // ── MODAL SUBMIT ──
  else if (interaction.isModalSubmit()) {
    if (interaction.customId === 'modal_applyseller') {
      const namaToko = interaction.fields.getTextInputValue('nama_toko');
      const jualan = interaction.fields.getTextInputValue('jualan');
      const pengalaman = interaction.fields.getTextInputValue('pengalaman');

      await interaction.reply({ content: '📨 Form lo sudah dikirim! Tunggu review dari admin ya.', ephemeral: true });

      // Kirim ke channel apply seller
      const applyChannel = interaction.guild.channels.cache.get(CONFIG.CHANNELS.SELLER_APPLY);
      if (applyChannel) {
        const embed = new EmbedBuilder()
          .setColor(0xFF9800)
          .setTitle('📝 Apply Seller Baru')
          .setThumbnail(interaction.user.displayAvatarURL())
          .addFields(
            { name: '👤 User', value: `<@${interaction.user.id}> (${interaction.user.tag})` },
            { name: '🏪 Nama Toko', value: namaToko },
            { name: '🛒 Jualan', value: jualan },
            { name: '📖 Pengalaman', value: pengalaman },
          )
          .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`approve_seller_${interaction.user.id}`).setLabel('✅ Approve').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`reject_seller_${interaction.user.id}`).setLabel('❌ Reject').setStyle(ButtonStyle.Danger),
        );

        applyChannel.send({ embeds: [embed], components: [row] });
      }
    }
  }
});

// ============================================================
// UPDATE STOCK CHANNEL
// ============================================================
async function updateStockChannel(guild, targetChannel = null) {
  const channel = targetChannel || guild.channels.cache.get(CONFIG.CHANNELS.STOCK_LIST);
  if (!channel) return;

  try {
    // Hapus pesan lama
    const msgs = await channel.messages.fetch({ limit: 10 });
    await channel.bulkDelete(msgs).catch(() => {});
  } catch (_) {}

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📦 Daftar Stok Seller')
    .setDescription('Stok tersedia dari verified seller server ini.')
    .setTimestamp()
    .setFooter({ text: 'Update otomatis setiap ada perubahan stok' });

  if (db.stocks.size === 0) {
    embed.addFields({ name: '😔 Kosong', value: 'Belum ada seller yang pasang stok.' });
  } else {
    for (const [sellerId, stocks] of db.stocks.entries()) {
      if (!stocks.length) continue;
      const rep = db.reputation.get(sellerId) || { pos: 0, neg: 0 };
      const list = stocks.map(s => `> 🔹 **${s.item}** — ${s.harga} (${s.jumlah}x)`).join('\n');
      embed.addFields({ name: `🏪 <@${sellerId}> | 👍${rep.pos} 👎${rep.neg}`, value: list });
    }
  }

  channel.send({ embeds: [embed] });
}

// ============================================================
// LOGIN
// ============================================================
client.login(CONFIG.TOKEN);
