#!/bin/sh
# Keep existing root commands pointed at the shipping Android project.
cd "$(dirname "$0")/apps/android" || exit 1
exec ./gradlew "$@"
