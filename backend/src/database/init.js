const mysql = require('mysql2/promise');
require('dotenv').config();

async function initDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  });

  try {
    await connection.execute(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'interactive_drama'}`);
    await connection.execute(`USE ${process.env.DB_NAME || 'interactive_drama'}`);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS drama_nodes (
        id INT PRIMARY KEY AUTO_INCREMENT,
        drama_id VARCHAR(50) NOT NULL,
        node_id VARCHAR(50) NOT NULL,
        title VARCHAR(200) NOT NULL,
        video_url VARCHAR(500) NOT NULL,
        video_duration INT NOT NULL,
        decision_time INT NOT NULL,
        is_ending BOOLEAN DEFAULT FALSE,
        parent_node_id VARCHAR(50),
        branch_label VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_node (drama_id, node_id)
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS user_watch_history (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id VARCHAR(100) NOT NULL,
        drama_id VARCHAR(50) NOT NULL,
        current_node_id VARCHAR(50) NOT NULL,
        selected_branch VARCHAR(50),
        watch_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_user_drama (user_id, drama_id)
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS cdn_cache_status (
        id INT PRIMARY KEY AUTO_INCREMENT,
        node_id VARCHAR(50) NOT NULL,
        region VARCHAR(50) NOT NULL,
        cache_hit INT DEFAULT 0,
        cache_miss INT DEFAULT 0,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_node_region (node_id, region)
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS drama_branches (
        id INT PRIMARY KEY AUTO_INCREMENT,
        drama_id VARCHAR(50) NOT NULL,
        parent_node_id VARCHAR(50) NOT NULL,
        child_node_id VARCHAR(50) NOT NULL,
        branch_text VARCHAR(200) NOT NULL,
        branch_order INT DEFAULT 0,
        popularity_score INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await seedSampleData(connection);

    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    throw error;
  } finally {
    await connection.end();
  }
}

async function seedSampleData(connection) {
  const dramaId = 'spy_story_001';
  
  const [rows] = await connection.execute('SELECT COUNT(*) as count FROM drama_nodes WHERE drama_id = ?', [dramaId]);
  if (rows[0].count > 0) {
    console.log('📦 Sample data already exists, skipping...');
    return;
  }

  const nodes = [
    { node_id: 'start', title: '故事开始 - 神秘的敲门声', video_url: 'https://cdn.example.com/videos/spy/start/playlist.m3u8', video_duration: 120, decision_time: 110, is_ending: false, parent_node_id: null, branch_label: null },
    { node_id: 'open_door', title: '开门 - 遇到神秘女子', video_url: 'https://cdn.example.com/videos/spy/open_door/playlist.m3u8', video_duration: 150, decision_time: 140, is_ending: false, parent_node_id: 'start', branch_label: '开门' },
    { node_id: 'climb_wall', title: '翻墙 - 潜入后院', video_url: 'https://cdn.example.com/videos/spy/climb_wall/playlist.m3u8', video_duration: 130, decision_time: 120, is_ending: false, parent_node_id: 'start', branch_label: '翻墙' },
    { node_id: 'trust_her', title: '相信她 - 获得情报', video_url: 'https://cdn.example.com/videos/spy/trust_her/playlist.m3u8', video_duration: 100, decision_time: 0, is_ending: true, parent_node_id: 'open_door', branch_label: '相信她' },
    { node_id: 'question_her', title: '质问她 - 暴露身份', video_url: 'https://cdn.example.com/videos/spy/question_her/playlist.m3u8', video_duration: 90, decision_time: 0, is_ending: true, parent_node_id: 'open_door', branch_label: '质问她' },
    { node_id: 'hide_bush', title: '躲进灌木丛 - 发现秘密', video_url: 'https://cdn.example.com/videos/spy/hide_bush/playlist.m3u8', video_duration: 110, decision_time: 0, is_ending: true, parent_node_id: 'climb_wall', branch_label: '躲进灌木丛' },
    { node_id: 'enter_house', title: '进入屋内 - 被发现', video_url: 'https://cdn.example.com/videos/spy/enter_house/playlist.m3u8', video_duration: 85, decision_time: 0, is_ending: true, parent_node_id: 'climb_wall', branch_label: '进入屋内' }
  ];

  for (const node of nodes) {
    await connection.execute(
      'INSERT INTO drama_nodes (drama_id, node_id, title, video_url, video_duration, decision_time, is_ending, parent_node_id, branch_label) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [dramaId, node.node_id, node.title, node.video_url, node.video_duration, node.decision_time, node.is_ending, node.parent_node_id, node.branch_label]
    );
  }

  const branches = [
    { parent_node_id: 'start', child_node_id: 'open_door', branch_text: '🚪 开门', branch_order: 1, popularity_score: 65 },
    { parent_node_id: 'start', child_node_id: 'climb_wall', branch_text: '🧱 翻墙', branch_order: 2, popularity_score: 35 },
    { parent_node_id: 'open_door', child_node_id: 'trust_her', branch_text: '💗 相信她', branch_order: 1, popularity_score: 45 },
    { parent_node_id: 'open_door', child_node_id: 'question_her', branch_text: '❓ 质问她', branch_order: 2, popularity_score: 55 },
    { parent_node_id: 'climb_wall', child_node_id: 'hide_bush', branch_text: '🌿 躲进灌木丛', branch_order: 1, popularity_score: 70 },
    { parent_node_id: 'climb_wall', child_node_id: 'enter_house', branch_text: '🏠 进入屋内', branch_order: 2, popularity_score: 30 }
  ];

  for (const branch of branches) {
    await connection.execute(
      'INSERT INTO drama_branches (drama_id, parent_node_id, child_node_id, branch_text, branch_order, popularity_score) VALUES (?, ?, ?, ?, ?, ?)',
      [dramaId, branch.parent_node_id, branch.child_node_id, branch.branch_text, branch.branch_order, branch.popularity_score]
    );
  }

  const regions = ['cn-east', 'cn-west', 'us-east', 'eu-west'];
  const nodeIds = nodes.map(n => n.node_id);
  
  for (const nodeId of nodeIds) {
    for (const region of regions) {
      await connection.execute(
        'INSERT INTO cdn_cache_status (node_id, region, cache_hit, cache_miss) VALUES (?, ?, ?, ?)',
        [nodeId, region, Math.floor(Math.random() * 1000), Math.floor(Math.random() * 100)]
      );
    }
  }

  console.log('✅ Sample data seeded successfully');
}

initDatabase().catch(console.error);
