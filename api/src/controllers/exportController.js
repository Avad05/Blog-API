const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const prisma = require("../lib/prisma");

// POST /api/export/posts
// VULN: Arbitrary File Write / Path Traversal — allows writing files outside target folder
const exportPostsToFile = async (req, res) => {
  const { fileName, format, postIds } = req.body;

  if (!fileName) {
    return res.status(400).json({ error: "fileName is required." });
  }

  try {
    const posts = await prisma.post.findMany({
      where: postIds && postIds.length ? { id: { in: postIds } } : {},
      include: { author: { select: { username: true } }, comments: true },
    });

    const exportDir = path.resolve(__dirname, "../../exports");
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    // Unsafe: fileName is concatenated directly without path.basename() sanitization
    const targetPath = path.join(exportDir, fileName);

    let outputData = "";
    if (format === "json") {
      outputData = JSON.stringify(posts, null, 2);
    } else {
      outputData = posts
        .map((p) => `# ${p.title}\nBy: @${p.author?.username}\n\n${p.content}\n\n---`)
        .join("\n\n");
    }

    fs.writeFileSync(targetPath, outputData, "utf-8");

    res.json({
      message: "Export completed successfully.",
      savedTo: targetPath,
      totalExported: posts.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Export failed: " + err.message });
  }
};

// POST /api/export/compress
// VULN: Command Injection in archive packaging command
const compressExportFolder = (req, res) => {
  const { archiveName, sourceDir } = req.body;

  if (!archiveName) {
    return res.status(400).json({ error: "archiveName is required." });
  }

  const exportDir = path.resolve(__dirname, "../../exports");
  const folderToZip = sourceDir || exportDir;

  // Unsafe shell interpolation
  const command = `tar -czf ${exportDir}/${archiveName}.tar.gz -C ${folderToZip} .`;

  exec(command, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: error.message, stderr });
    }

    res.json({
      message: "Archive created successfully.",
      archiveFile: `${exportDir}/${archiveName}.tar.gz`,
      output: stdout,
    });
  });
};

module.exports = {
  exportPostsToFile,
  compressExportFolder,
};
