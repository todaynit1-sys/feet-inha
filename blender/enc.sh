# 렌더 프레임 → 영상 (측정·추적 0-270, 합성 258-396, 처음과 끝은 0.5초 겹쳐 이어 붙임)
set -e
O="$(cd "$(dirname "$0")/.." && pwd)/assets/video"; mkdir -p "$O"
F="[0:v]format=gbrp,settb=1/24,setpts=N[a];[1:v]format=gbrp,settb=1/24,setpts=N[c];[2:v]format=gbrp,settb=1/24,setpts=N[h];[a][c]xfade=transition=fade:duration=0.5:offset=10.75[x];[x]settb=1/24[y];[y][h]xfade=transition=fade:duration=0.5:offset=16.0,trim=start=0.5:end=16.0,setpts=PTS-STARTPTS,fps=24"
IN="-framerate 24 -start_number 0 -i fr/ab_%04d.png -framerate 24 -start_number 258 -i fr/c_%04d.png -framerate 24 -start_number 0 -t 0.5 -i fr/ab_%04d.png"
ffmpeg -v error -y $IN -filter_complex "$F" -c:v ffv1 master.mkv
ffmpeg -v error -y -i master.mkv -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=1600:900:out_color_matrix=bt709" -c:v libx264 -preset slow -crf 23 -x264-params chroma-qp-offset=-3:aq-mode=3 -g 24 -movflags +faststart "$O/hero.mp4" &
ffmpeg -v error -y -i master.mkv -pix_fmt yuv420p -vf "scale=960:540:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset slow -crf 25 -x264-params chroma-qp-offset=-3:aq-mode=3 -g 24 -movflags +faststart "$O/hero-m.mp4" &
wait
ffmpeg -v error -y -i master.mkv -pix_fmt yuv420p10le -vf "scale=1600:900:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libsvtav1 -preset 5 -crf 32 -g 24 "$O/hero.webm"
ffmpeg -v error -y -i master.mkv -pix_fmt yuv420p10le -vf "scale=960:540:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libsvtav1 -preset 5 -crf 34 -g 24 "$O/hero-m.webm"
ffmpeg -v error -y -i master.mkv -frames:v 1 -quality 82 "$O/hero-poster.webp"
ls -la "$O"; ffprobe -v error -show_entries format=duration:stream=nb_frames,codec_name "$O/hero.mp4"
