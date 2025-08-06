const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Calculate file MD5 hash
function calculateFileMD5(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('md5');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

// Recursively get all files in directory
function getAllFiles(dirPath, arrayOfFiles = []) {
  const files = fs.readdirSync(dirPath);

  files.forEach(file => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// Generate file list and MD5
function generateFileList(dirPath, outputPath) {
  const files = getAllFiles(dirPath);
  const fileList = {};

  files.forEach(file => {
    const relativePath = path.relative(dirPath, file);
    fileList[relativePath] = calculateFileMD5(file);
  });

  // Store file list
  fs.writeFileSync(outputPath, JSON.stringify(fileList, null, 2));
  console.log(`File list generated, saved at ${outputPath}`);
  
  return fileList;
}

// Compare two version file lists
function compareFileLists(oldList, newList) {
  const changes = {
    added: [],
    modified: []
  };

  // Find added and modified files
  for (const file in newList) {
    if (!oldList[file]) {
      changes.added.push(file);
    } else if (oldList[file] !== newList[file]) {
      changes.modified.push(file);
    }
  }

  return changes;
}

// Create patch folder and copy changed files
function createPatchFolder(changes, sourcePath, patchPath) {
  if (!fs.existsSync(patchPath)) {
    fs.mkdirSync(patchPath, { recursive: true });
  }

  // Copy changed files
  [...changes.added, ...changes.modified].forEach(file => {
    const sourceFull = path.join(sourcePath, file);
    const destFull = path.join(patchPath, file);
    
    // Ensure target directory exists
    const destDir = path.dirname(destFull);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    
    // Copy file
    fs.copyFileSync(sourceFull, destFull);
    console.log(`Copied file ${file} to patch folder`);
  });
}

// Main function
function main(oldVersion, newVersion, patchFolder) {
  // Generate old version file list
  const oldListPath = path.join(oldVersion, 'filelist.json');
  let oldList;
  
  if (fs.existsSync(oldListPath)) {
    oldList = JSON.parse(fs.readFileSync(oldListPath, 'utf8'));
  } else {
    oldList = generateFileList(oldVersion, oldListPath);
  }
  
  // Generate new version file list
  const newListPath = path.join(newVersion, 'filelist.json');
  const newList = generateFileList(newVersion, newListPath);
  
  // Compare file lists, find changes
  const changes = compareFileLists(oldList, newList);
  
  // Create patch folder
  createPatchFolder(changes, newVersion, patchFolder);
  
  // Save change records
  fs.writeFileSync(
    path.join(patchFolder, 'changes.json'), 
    JSON.stringify(changes, null, 2)
  );
  
  console.log(`
    Number of new files: ${changes.added.length}
    Number of modified files: ${changes.modified.length}
    Patch folder created at: ${patchFolder}
  `);
}

// Example usage
// node Index.js "old_version_path" "new_version_path" "patch_folder_path"
if (require.main === module) {
  if (process.argv.length < 5) {
    console.log('Usage: node index.js <old version path> <new version path> <patch folder path>');
    process.exit(1);
  }
  
  const oldVersion = process.argv[2];
  const newVersion = process.argv[3];
  const patchFolder = process.argv[4];
  
  main(oldVersion, newVersion, patchFolder);
}

module.exports = {
  generateFileList,
  compareFileLists,
  createPatchFolder,
  main
};
