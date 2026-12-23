# 장면 프레임 → 영상·정지 그림·이름표 좌표.  bash enc2.sh 장면…
V="${V:-C:/신현준/홈페이지/feet-inha/assets/video}"; F=fr2
for s in "$@"; do n=$(ls $F/${s}_*.png | wc -l); last=$(printf %04d $((n-22)))
ffmpeg -v error -y -framerate 24 -i $F/${s}_%04d.png -vf format=yuv420p -c:v libx264 -preset slow -crf 24 -x264-params chroma-qp-offset=-3:aq-mode=3 -g 24 -movflags +faststart -color_primaries bt709 -color_trc bt709 -colorspace bt709 $V/$s.mp4
ffmpeg -v error -y -framerate 24 -i $F/${s}_%04d.png -vf format=yuv420p10le -c:v libsvtav1 -preset 5 -crf 34 -g 24 -color_primaries bt709 -color_trc bt709 -colorspace bt709 $V/$s.webm
ffmpeg -v error -y -i $F/${s}_0000.png -c:v libwebp -quality 72 $V/$s-0.webp
ffmpeg -v error -y -i $F/${s}_$last.png -c:v libwebp -quality 80 $V/$s.webp; done; ls -la $V | awk '{print $5,$9}'
