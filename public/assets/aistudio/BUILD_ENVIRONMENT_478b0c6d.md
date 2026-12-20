# Build Environment Specification — LIVOXY 2.0

**Product:** LIVOXY Personal Operating System  
**Version:** `2.0.0`  
**Capture Date:** September 9, 2026  

---

## 1. Operating System & Host Environment

* **Host OS:** Microsoft Windows 11 Enterprise (Version 10.0.26200.9445, 25H2)
* **Architecture:** `x86_64` / `windows_x64`
* **Shell Environment:** PowerShell 7 / Windows Terminal

---

## 2. Flutter & Dart Toolchain

* **Flutter Version:** `3.44.9` (Channel: `stable`)
* **Framework Revision:** `6b182d2c75`
* **Engine Revision:** `5a2a6a42cc` / `b9499e4c25212536ba3a4eec4f5c1905fb3214fe`
* **Dart SDK Version:** `3.12.2` (stable)
* **DevTools Version:** `2.57.0`

---

## 3. Android Build Toolchain

* **Android SDK Version:** `36.0.0`
* **Android Target Platform:** `android-37.0`
* **Android Build Tools:** `36.0.0`
* **Java Development Kit (JDK):** OpenJDK 17.0.x
* **Gradle / AGP:** Gradle 8.x with Kotlin DSL (`build.gradle.kts`)
* **Minimum Android SDK:** API 21 (Android 5.0 Lollipop)
* **Target Android SDK:** API 34+

---

## 4. Windows Desktop Build Toolchain

* **Compiler Suite:** Microsoft Visual Studio Enterprise 2026 (v18.8.12023.21)
* **C++ Toolset:** MSVC v143+ x64 toolset
* **Windows SDK:** Windows 10/11 SDK (10.0.26100.0)
* **CMake:** Bundled CMake via Flutter build toolchain
