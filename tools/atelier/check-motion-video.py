"""Decode a draft clip with the same OpenCV environment as ShellLoom HD."""

import json
import sys

import cv2


def inspect(filename):
    video = cv2.VideoCapture(filename)
    try:
        if not video.isOpened():
            raise ValueError("Cannot decode preview.mp4")
        fps = video.get(cv2.CAP_PROP_FPS)
        if not abs(fps - 24) < 0.01:
            raise ValueError("Expected a 24 fps preview")
        frames = 0
        while True:
            ok, image = video.read()
            if not ok:
                break
            height, width = image.shape[:2]
            if height != width or frames >= 168:
                raise ValueError("Expected a square preview of at most seven seconds")
            if frames == 0:
                size = width
            elif width != size:
                raise ValueError("The video dimensions changed")
            frames += 1
        if frames < 48:
            raise ValueError("Expected at least two seconds of decodable video")
        return dict(frames=frames, fps=fps, width=size, height=size)
    finally:
        video.release()


if __name__ == "__main__":
    print(json.dumps(inspect(sys.argv[1])))
