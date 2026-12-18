use std::fmt;

/// Typed errors occurring during shell registry access, registration, or mutation.
#[derive(Debug)]
pub enum RegistryError {
    InvalidId(String),
    AlreadyExists(String),
    NotFound(String),
    ProtectedCoreShell(String),
    PathTraversal(String),
    UnsupportedEntryType(String),
    CorruptStore(String),
    Io(std::io::Error),
}

impl fmt::Display for RegistryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidId(id) => write!(f, "Invalid shell identifier: '{id}'"),
            Self::AlreadyExists(id) => write!(f, "Shell already exists in registry: '{id}'"),
            Self::NotFound(id) => write!(f, "Shell not found in registry: '{id}'"),
            Self::ProtectedCoreShell(id) => {
                write!(f, "Cannot modify or overwrite protected core shell: '{id}'")
            }
            Self::PathTraversal(path) => {
                write!(f, "Path traversal attempt detected in shell id: '{path}'")
            }
            Self::UnsupportedEntryType(entry) => {
                write!(f, "Unsupported registry entry type: '{entry}'")
            }
            Self::CorruptStore(msg) => write!(f, "Registry store is corrupt or unreadable: {msg}"),
            Self::Io(err) => write!(f, "I/O error during registry operation: {err}"),
        }
    }
}

impl std::error::Error for RegistryError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Io(err) => Some(err),
            _ => None,
        }
    }
}

impl From<std::io::Error> for RegistryError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

/// Typed errors occurring during BYO character pack validation, unpacking, or import.
#[derive(Debug)]
pub enum PackImportError {
    InvalidId(String),
    ProtectedCoreShell(String),
    PathTraversal(String),
    UnsupportedEntryType(String),
    ResourceLimitExceeded(String),
    ChecksumMismatch { expected: String, actual: String },
    SchemaUnsupported(String),
    CorruptStore(String),
    Io(std::io::Error),
}

impl fmt::Display for PackImportError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidId(id) => write!(f, "Invalid pack identifier or slug: '{id}'"),
            Self::ProtectedCoreShell(id) => {
                write!(f, "Pack cannot overwrite protected core shell: '{id}'")
            }
            Self::PathTraversal(path) => {
                write!(f, "Pack archive contains illegal path traversal: '{path}'")
            }
            Self::UnsupportedEntryType(entry) => {
                write!(
                    f,
                    "Pack contains forbidden file or symlink entry: '{entry}'"
                )
            }
            Self::ResourceLimitExceeded(msg) => {
                write!(f, "Pack exceeded resource security limit: {msg}")
            }
            Self::ChecksumMismatch { expected, actual } => {
                write!(
                    f,
                    "Pack manifest checksum mismatch: expected {expected}, actual {actual}"
                )
            }
            Self::SchemaUnsupported(version) => {
                write!(
                    f,
                    "Pack schema version '{version}' is unsupported by this engine"
                )
            }
            Self::CorruptStore(msg) => write!(f, "Pack archive is corrupt or malformed: {msg}"),
            Self::Io(err) => write!(f, "I/O error during pack import: {err}"),
        }
    }
}

impl std::error::Error for PackImportError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Io(err) => Some(err),
            _ => None,
        }
    }
}

impl From<std::io::Error> for PackImportError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

impl From<RegistryError> for PackImportError {
    fn from(err: RegistryError) -> Self {
        match err {
            RegistryError::InvalidId(s) => Self::InvalidId(s),
            RegistryError::ProtectedCoreShell(s) => Self::ProtectedCoreShell(s),
            RegistryError::PathTraversal(s) => Self::PathTraversal(s),
            RegistryError::UnsupportedEntryType(s) => Self::UnsupportedEntryType(s),
            RegistryError::Io(e) => Self::Io(e),
            other => Self::CorruptStore(other.to_string()),
        }
    }
}
