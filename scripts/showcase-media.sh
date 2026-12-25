#!/bin/sh
# Turns full-size showcase videos into light copies and stills for the site.
# Runs inside the dev image: showcase-media.sh <in dir> <out dir>
set -e
started=0
for file in "$1"/*.mp4; do
  name=$(basename "$file" .mp4)
  ffmpeg -v error -y -i "$file" -vf scale=540:-2 -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -an -movflags +faststart -threads 2 "$2/$name.mp4" &
  i=0
  for second in 2.4 4.4 9.6 12.4 15.2; do
    i=$((i + 1))
    ffmpeg -v error -y -ss $second -i "$file" -frames:v 1 -vf scale=432:-2 -c:v libwebp -quality 76 "$2/$name-$i.webp"
  done
  # Three encoders at a time.
  started=$((started + 1))
  [ $((started % 3)) -ne 0 ] || wait
done
wait
