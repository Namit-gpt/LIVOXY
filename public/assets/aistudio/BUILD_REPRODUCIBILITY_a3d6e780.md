# Build Reproducibility Guide — LIVOXY 2.0

**Product:** LIVOXY Personal Operating System  
**Release Target:** `2.0.0`  
**Git Tag:** `v2.0.0`  

---

## 1. Provenance Architecture

To guarantee verifiable integrity, LIVOXY 2.0 enforces a single, unbroken chain of provenance:

```
[ Certified Source Commit ]
           │
           ▼
[ Exact Environment (Flutter 3.44.9 / Dart 3.12.2) ]
           │
           ▼
[ Deterministic Release Build Commands ]
           │
           ▼
[ Compiled Release Artifacts ]
           │
           ▼
[ Cryptographic Hashes (SHA256SUMS.txt) ]
```

---

## 2. Step-by-Step Reproduction Instructions

### Step 1: Source Repository Checkout
```bash
git clone <repository_url>
cd LIFE_OS
git checkout v2.0.0
```

### Step 2: Environment Verification
Ensure the build machine matches `BUILD_ENVIRONMENT.md`:
```bash
flutter --version
# Expected: Flutter 3.44.9, Dart 3.12.2

flutter doctor
# Verify Android toolchain (SDK 36.0.0) and Visual Studio (MSVC) are active
```

### Step 3: Dependency Resolution
```bash
flutter pub get
```

### Step 4: Execute Static Analysis & Certification Gates
```bash
flutter analyze
# Expected: No issues found!

flutter test test/unit/final_certification_master_test.dart
# Expected: All 25 canonical invariant tests pass
```

### Step 5: Compile Release Artifacts

#### Android APK:
```bash
flutter build apk --release
# Generated artifact location:
# build/app/outputs/flutter-apk/app-release.apk
```

#### Windows Desktop Executable:
```bash
flutter build windows --release
# Generated artifact location:
# build/windows/x64/runner/Release/livoxy.exe
```

### Step 6: Hash Verification
Calculate SHA-256 hashes of the generated outputs and compare against `SHA256SUMS.txt`:
```powershell
Get-FileHash -Algorithm SHA256 build\app\outputs\flutter-apk\app-release.apk
Get-FileHash -Algorithm SHA256 build\windows\x64\runner\Release\livoxy.exe
```
