///|
/// File I/O for MoonScribe (src/lib/fs.mbt)
/// Pure MoonBit — no FFI/WebView dependencies.
///
/// Provides:
///   read_file(path) -> String raise IOError
///   write_file(path, content) -> Unit raise IOError

// ============================================================
// Error type
// ============================================================

///| Represents file I/O errors with human-readable messages.
pub(all) suberror IOError {
  FileNotFound(String)
  PermissionDenied(String)
  IOError(String)
}

pub impl Show for IOError with output(self, logger) {
  match self {
    FileNotFound(path) =>
      logger.write_string("Error: ファイルが見つかりません: \{path}")
    PermissionDenied(path) =>
      logger.write_string("Error: 読み取り権限がありません: \{path}")
    IOError(msg) => logger.write_string("Error: I/O エラー: \{msg}")
  }
}

// ============================================================
// Path helpers
// ============================================================

///| Split a file path into (directory, filename).
///  path_components("a/b/c.md")  -> ("a/b", "c.md")
///  path_components("file.md")   -> (".", "file.md")
///  path_components("/a/b.md")   -> ("/a", "b.md")
///  path_components("a/b/")      -> ("a/b", "") -- note: trailing slash stripped first
fn path_components(path : String) -> (String, String) {
  // Strip trailing slash ("a/b/" → "a/b") to avoid empty filename
  let path = if path.length() > 1 && path[path.length() - 1] == '/' {
    path[:path.length() - 1].to_string()
  } else {
    path
  }
  let len = path.length()
  let mut i = len - 1
  while i >= 0 && path[i] != '/' {
    i = i - 1
  }
  if i < 0 {
    (".", path)
  } else if i == 0 {
    ("/", path[1:].to_string())
  } else {
    (path[:i].to_string(), path[i + 1:].to_string())
  }
}

// ============================================================
// Constants
// ============================================================

///| Maximum file size that can be read (10MB). Prevents OOM on large files.
pub let max_file_size : Int = 10 * 1024 * 1024

// ============================================================
// File I/O
// ============================================================

///| Read a file as a UTF-8 string.
///  - Normalizes the path via realpath (パストラバーサル防止).
///  - Raises IOError::FileNotFound if the path does not exist.
///  - Raises IOError::PermissionDenied if the file cannot be read.
///  - Raises IOError::IOError if the file exceeds 10MB or UTF-8 decoding fails.
pub async fn read_file(path : String) -> String raise IOError {
  // Step 1: normalize path (resolves ../ and symlinks)
  let normalized = try {
    @fs.realpath(path)
  } catch {
    @os_error.OSError(_) as err if err.is_ENOENT() =>
      raise IOError::FileNotFound(path)
    @os_error.OSError(_) as err if err.is_EACCES() =>
      raise IOError::PermissionDenied(path)
    err => raise IOError::IOError(err.to_string())
  }
  // Step 2: read raw bytes
  let bytes = try {
    @fs.read_file(normalized).binary()
  } catch {
    @os_error.OSError(_) as err if err.is_ENOENT() =>
      raise IOError::FileNotFound(path)
    @os_error.OSError(_) as err if err.is_EACCES() =>
      raise IOError::PermissionDenied(path)
    err => raise IOError::IOError(err.to_string())
  }
  // Step 3: file size check (10MB limit)
  if bytes.length() > max_file_size {
    raise IOError::IOError("ファイルが大きすぎます（上限 10MB）")
  }
  // Step 4: UTF-8 decode
  try {
    @utf8.decode(bytes)
  } catch {
    _ => raise IOError::IOError("UTF-8 デコードエラー")
  }
}

///| Write content to a file as UTF-8.
///  Creates the file if it does not exist; overwrites if it does.
///  Normalizes the parent directory via realpath (パストラバーサル防止).
///  Raises IOError::FileNotFound if the parent directory does not exist.
///  Raises IOError::PermissionDenied if the file cannot be written.
///  Raises IOError::IOError for any other I/O failure.
pub async fn write_file(path : String, content : String) -> Unit raise IOError {
  // Step 1: normalize parent directory (resolves ../ and symlinks).
  //         realpath cannot be called on non-existent files, so the parent dir
  //         is normalized instead and then rejoined with the filename.
  let (dir, filename) = path_components(path)
  let normalized_dir = try {
    @fs.realpath(dir)
  } catch {
    @os_error.OSError(_) as err if err.is_ENOENT() =>
      raise IOError::FileNotFound(path)
    @os_error.OSError(_) as err if err.is_EACCES() =>
      raise IOError::PermissionDenied(path)
    err => raise IOError::IOError(err.to_string())
  }
  let normalized = normalized_dir + "/" + filename
  // Step 2: write content to the normalized path
  try {
    @fs.write_file(normalized, content, create=0o644, truncate=true)
  } catch {
    @os_error.OSError(_) as err if err.is_ENOENT() =>
      raise IOError::FileNotFound(path)
    @os_error.OSError(_) as err if err.is_EACCES() =>
      raise IOError::PermissionDenied(path)
    err => raise IOError::IOError(err.to_string())
  }
}
