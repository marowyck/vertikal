#!/bin/sh
# Turns the full-size videos and pictures of make-showcase.ts into light copies for the site.
# Runs inside the dev image: showcase-media.sh <in dir> <out dir>
set -e
started=0
while read -r name second; do
  ffmpeg -v error -y -ss "$second" -i "$1/$name.mp4" -frames:v 1 -vf scale=480:-2 -c:v libwebp -quality 76 "$2/$name.webp" < /dev/null
  ffmpeg -v error -y -i "$1/$name.mp4" -vf scale=540:-2 -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -an -movflags +faststart -threads 2 "$2/$name.mp4" < /dev/null &
  # Three encoders at a time.
  started=$((started + 1))
  [ $((started % 3)) -ne 0 ] || wait
done < "$1/covers.txt"
wait
for file in "$1"/*-menu-*.jpg; do
  ffmpeg -v error -y -i "$file" -vf scale=360:-2 -c:v libwebp -quality 74 "$2/$(basename "$file" .jpg).webp"
done
