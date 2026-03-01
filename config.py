import datetime

# Video Path
VIDEO_CONFIG = {
    "VIDEO_CAP" : "test1.mp4",           # 0 means "Use Webcam"
    "IS_CAM" : False,           # True means "Live Camera"
    "CAM_APPROX_FPS": 30,
    "HIGH_CAM": False,
    "START_TIME": datetime.datetime.now()
}

# YOLO Configuration
YOLO_CONFIG = {
    "WEIGHTS_PATH" : "YOLOv4-tiny/yolov4-tiny.weights",
    "CONFIG_PATH" : "YOLOv4-tiny/yolov4-tiny.cfg"
}

# General Settings
SHOW_PROCESSING_OUTPUT = True
SHOW_DETECT = True
DATA_RECORD = True            # Set to False to avoid saving huge files for now
DATA_RECORD_RATE = 10
RE_CHECK = False
RE_START_TIME = datetime.time(0,0,0) 
RE_END_TIME = datetime.time(23,0,0)
SD_CHECK = True                # Turn on Social Distance Check
SHOW_VIOLATION_COUNT = True
SHOW_TRACKING_ID = True
SOCIAL_DISTANCE = 50
ABNORMAL_CHECK = True
ABNORMAL_MIN_PEOPLE = 5
ABNORMAL_ENERGY = 1866
ABNORMAL_THRESH = 0.66
MIN_CONF = 0.3
NMS_THRESH = 0.2
FRAME_SIZE = 480
TRACK_MAX_AGE = 3