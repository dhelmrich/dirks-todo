#!/usr/bin/env bash
# Android build environment for this project.
#
#   source scripts/android-env.sh
#
# Picks a JDK that actually contains javac (Gradle needs a compiler, not a JRE)
# and the Android SDK that is mounted on this machine. Every candidate is
# checked before use, so the same script works on the container and on a
# workstation with Android Studio.

_detect_jdk() {
  local candidate
  for candidate in \
    "${JAVA_HOME:-}" \
    /opt/android-studio/jbr \
    "${HOME}/.local/lib/jvm"/* \
    /usr/lib/jvm/*; do
    if [ -n "${candidate}" ] && [ -x "${candidate}/bin/javac" ] && [ -x "${candidate}/bin/java" ]; then
      printf '%s\n' "${candidate}"
      return 0
    fi
  done
  return 1
}

_detect_sdk() {
  local candidate
  for candidate in \
    "${ANDROID_HOME:-}" \
    "${ANDROID_SDK_ROOT:-}" \
    /opt/android-sdk \
    "${HOME}/Android/Sdk"; do
    if [ -n "${candidate}" ] && [ -d "${candidate}/platform-tools" ]; then
      printf '%s\n' "${candidate}"
      return 0
    fi
  done
  return 1
}

if ! _jdk="$(_detect_jdk)"; then
  echo "android-env: no JDK with javac found." >&2
  echo "Install Eclipse Temurin 21 (or use Android Studio's JBR) and set JAVA_HOME." >&2
  return 1 2>/dev/null || exit 1
fi

if ! _sdk="$(_detect_sdk)"; then
  echo "android-env: no Android SDK found. Set ANDROID_HOME." >&2
  return 1 2>/dev/null || exit 1
fi

export JAVA_HOME="${_jdk}"
export ANDROID_HOME="${_sdk}"
export ANDROID_SDK_ROOT="${_sdk}"
export PATH="${JAVA_HOME}/bin:${ANDROID_HOME}/platform-tools:${ANDROID_HOME}/cmdline-tools/latest/bin:${PATH}"

unset -f _detect_jdk _detect_sdk
unset _jdk _sdk

# When executed rather than sourced, show what would be exported.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  echo "JAVA_HOME=${JAVA_HOME}"
  echo "ANDROID_HOME=${ANDROID_HOME}"
  "${JAVA_HOME}/bin/javac" -version
  "${ANDROID_HOME}/platform-tools/adb" version | head -1
fi
