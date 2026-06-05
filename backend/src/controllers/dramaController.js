const { pool } = require('../database/connection');

async function getDramaOptions(req, res) {
  const { drama_id, current_node_id, user_id, region = 'cn-east' } = req.body;

  if (!drama_id || !current_node_id || !user_id) {
    return res.status(400).json({ 
      error: 'Missing required fields', 
      required: ['drama_id', 'current_node_id', 'user_id'] 
    });
  }

  const connection = await pool.getConnection();
  await connection.beginTransaction();

  try {
    const [nodeRows] = await connection.execute(
      'SELECT * FROM drama_nodes WHERE drama_id = ? AND node_id = ?',
      [drama_id, current_node_id]
    );

    if (nodeRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Node not found' });
    }

    const currentNode = nodeRows[0];

    if (currentNode.is_ending) {
      await connection.rollback();
      return res.json({ 
        is_ending: true, 
        message: 'This is an ending node, no more branches' 
      });
    }

    const [branchRows] = await connection.execute(
      `SELECT b.*, n.video_url, n.video_duration, n.decision_time, n.title, n.is_ending
       FROM drama_branches b
       JOIN drama_nodes n ON b.drama_id = n.drama_id AND b.child_node_id = n.node_id
       WHERE b.drama_id = ? AND b.parent_node_id = ?
       ORDER BY b.branch_order ASC`,
      [drama_id, current_node_id]
    );

    if (branchRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'No branches found for this node' });
    }

    const branchesWithCDN = await Promise.all(
      branchRows.map(async (branch) => {
        const [cdnRows] = await connection.execute(
          'SELECT cache_hit, cache_miss FROM cdn_cache_status WHERE node_id = ? AND region = ?',
          [branch.child_node_id, region]
        );

        const cdnData = cdnRows[0] || { cache_hit: 0, cache_miss: 1 };
        const hitRate = cdnData.cache_miss === 0 ? 1 : cdnData.cache_hit / (cdnData.cache_hit + cdnData.cache_miss);

        return {
          node_id: branch.child_node_id,
          branch_text: branch.branch_text,
          video_url: branch.video_url,
          title: branch.title,
          video_duration: branch.video_duration,
          decision_time: branch.decision_time,
          is_ending: branch.is_ending,
          popularity_score: branch.popularity_score,
          cdn_hit_rate: hitRate,
          cdn_cache_count: cdnData.cache_hit
        };
      })
    );

    branchesWithCDN.sort((a, b) => {
      const scoreA = a.popularity_score * 0.6 + a.cdn_hit_rate * 100 * 0.4;
      const scoreB = b.popularity_score * 0.6 + b.cdn_hit_rate * 100 * 0.4;
      return scoreB - scoreA;
    });

    const topBranches = branchesWithCDN.slice(0, 2);

    await connection.execute(
      `UPDATE drama_branches 
       SET popularity_score = popularity_score + 1 
       WHERE drama_id = ? AND child_node_id IN (${topBranches.map(() => '?').join(',')})`,
      [drama_id, ...topBranches.map(b => b.node_id)]
    );

    await connection.execute(
      'INSERT INTO user_watch_history (user_id, drama_id, current_node_id, selected_branch) VALUES (?, ?, ?, ?)',
      [user_id, drama_id, current_node_id, 'pending']
    );

    await connection.commit();

    return res.json({
      drama_id,
      current_node_id,
      next_options: topBranches,
      preload_recommendation: topBranches[0]?.node_id,
      decision_deadline: currentNode.decision_time
    });

  } catch (error) {
    await connection.rollback();
    console.error('Error in getDramaOptions:', error);
    return res.status(500).json({ error: 'Internal server error', message: error.message });
  } finally {
    connection.release();
  }
}

async function recordBranchSelection(req, res) {
  const { drama_id, node_id, user_id, selected_branch, region = 'cn-east' } = req.body;

  if (!drama_id || !node_id || !user_id || !selected_branch) {
    return res.status(400).json({ 
      error: 'Missing required fields',
      required: ['drama_id', 'node_id', 'user_id', 'selected_branch']
    });
  }

  const connection = await pool.getConnection();
  await connection.beginTransaction();

  try {
    await connection.execute(
      `UPDATE user_watch_history 
       SET selected_branch = ? 
       WHERE user_id = ? AND drama_id = ? AND current_node_id = ?
       ORDER BY watch_timestamp DESC 
       LIMIT 1`,
      [selected_branch, user_id, drama_id, node_id]
    );

    await connection.execute(
      `UPDATE drama_branches 
       SET popularity_score = popularity_score + 5 
       WHERE drama_id = ? AND child_node_id = ?`,
      [drama_id, selected_branch]
    );

    await connection.execute(
      `UPDATE cdn_cache_status 
       SET cache_hit = cache_hit + 1 
       WHERE node_id = ? AND region = ?`,
      [selected_branch, region]
    );

    const [nodeRows] = await connection.execute(
      'SELECT * FROM drama_nodes WHERE drama_id = ? AND node_id = ?',
      [drama_id, selected_branch]
    );

    await connection.commit();

    return res.json({
      success: true,
      next_node: nodeRows[0] || null
    });

  } catch (error) {
    await connection.rollback();
    console.error('Error in recordBranchSelection:', error);
    return res.status(500).json({ error: 'Internal server error', message: error.message });
  } finally {
    connection.release();
  }
}

async function getDramaTree(req, res) {
  const { drama_id } = req.params;

  try {
    const [nodes] = await pool.execute(
      'SELECT * FROM drama_nodes WHERE drama_id = ? ORDER BY node_id',
      [drama_id]
    );

    const [branches] = await pool.execute(
      'SELECT * FROM drama_branches WHERE drama_id = ?',
      [drama_id]
    );

    return res.json({
      drama_id,
      nodes: nodes.map(n => ({
        id: n.node_id,
        title: n.title,
        is_ending: n.is_ending,
        video_duration: n.video_duration,
        parent: n.parent_node_id,
        branch_label: n.branch_label
      })),
      branches: branches.map(b => ({
        source: b.parent_node_id,
        target: b.child_node_id,
        text: b.branch_text,
        popularity: b.popularity_score
      }))
    });

  } catch (error) {
    console.error('Error in getDramaTree:', error);
    return res.status(500).json({ error: 'Internal server error', message: error.message });
  }
}

async function getUserWatchHistory(req, res) {
  const { drama_id, user_id } = req.query;

  if (!drama_id || !user_id) {
    return res.status(400).json({ error: 'Missing drama_id or user_id' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT * FROM user_watch_history 
       WHERE user_id = ? AND drama_id = ? 
       ORDER BY watch_timestamp ASC`,
      [user_id, drama_id]
    );

    return res.json({
      user_id,
      drama_id,
      history: rows
    });

  } catch (error) {
    console.error('Error in getUserWatchHistory:', error);
    return res.status(500).json({ error: 'Internal server error', message: error.message });
  }
}

module.exports = {
  getDramaOptions,
  recordBranchSelection,
  getDramaTree,
  getUserWatchHistory
};
