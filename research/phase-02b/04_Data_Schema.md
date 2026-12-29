# 04　逐帧记录 v2

导入 UTF-8 JSON 数组、含 rows 的对象或带列名 CSV。JSON null 与 CSV 空字段表示缺失，数值 0 保留。任一批次需同一来源、会话、受试者和试次。不可将他人的压力拼到动作上。以下为手工构造的格式例子。

```csv
session_id,trial_id,source_id,clock,data_origin,timestamp,raw_time,activity,left_knee_angle,right_knee_angle,pose_confidence
example,demo,manual,script_ms,synthetic,0,0,standup,170,171,1
example,demo,manual,script_ms,synthetic,63,63,standup,168,,0.4
```

|列|含义与约束|
|---|---|
|session_id, trial_id, source_id, clock, data_origin|必需非空文字。source_id 对应可追溯采集文件或生成器；subject_id 可选，需在文件内固定，使用匿名编号。|
|timestamp, raw_time|必需。分析时间为非负严格递增 ms，模型使用实差；raw_time 保留原时间，clock 指其域及单位。相机为帧回调相对时间与媒体 ms，非曝光绝对时刻。样例脚本 0–12000 ms，每 50 ms 一点，仅限该样例。|
|activity, left_knee_angle, right_knee_angle|三列必需，活动代码见 02。角度为内角 °，伸直约 180。左右均可为空。|
|pose_confidence, si, fatigue, speed, baseline|置信代理 0–1，缺失则 V2 拒绝。SI 为不对称 %，symmetry_index 为对称分，方向相反。其他字段沿用 02，基值可数值或活动映射。|
|pressure_left, pressure_right, pressure_single|归一化无量纲值，单值不复制。若有输入数值需 pressure_unit=normalized、pressure_source 及同分析时钟的 pressure_time≤timestamp。实物其它单位需先另行审核转换。虚拟覆盖只改分析列，原值在 input。|
|emg, emg_unit|仅已有 public_real 或 hardware_real 且有单位的实测记录允许。无该模态则跳过噪声注入。当前算法不使用 EMG。|
|left_angular_velocity, right_angular_velocity, movement_phase|滤波后 °/s，上升伸展为正，首帧或中断可空。movement_quality 不从稀疏记录伪造，原游戏单次评分留在原项目。|
|pose_valid, pressure_valid, sensor_quality, pose_issue|有效性、综合状态与运动异常。压力限制与状态见 05、06。|
|assist_level_v1, assist_level_common, assist_level_v2, decision_status, reason_codes|软件等级 0–50 或空，外层状态及理由对应 V2。v1、v1_common、v2 为完整决策对象。|
|input, config, events, signal_origin, policy_version, other|原始记录、全配置、扰动标签、是否扰动、算法版本及额外基线。CSV 对象列用双引号转义的 JSON。完整 JSON 另含 summary。|

data_origin 指原动作来源。public_real 为公开实测，camera_real 为摄像估计，hardware_real 为有证据的设备采集，synthetic 为人工信号，simulation 为数学模拟，original_project 必须附 original_kind=real/simulated/unknown。导入标记只代表提供者的声明，软件无法验证其真实性。pressure_source 独立于动作，可为同源、simulation、synthetic 或缺省 none。分析列需结合 events 和 signal_origin 解释，不能把扰动后数值当实测。

原 NUS 文本可用 .jsonl 每行一包，需明确设备 ts 为 ms、至少一侧角度、同一连续试次。packetLog 按第一包归零，保留原包、原时间及裁剪前值，标 original_project/unknown。未提供姿态置信度时不沿用旧 BLE 的固定 1。未知时基、跨重启和不同设备不能直接混入。旧 exportVersion 1 摘要无法回放。普通导入默认关闭虚拟压力，Lab 自有导出恢复原配置。
