# Python 模块：backend/builtin_modules/rf_complex_envelope_pulse_feature_extractor.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions、backend.simulation_functions。
"""Pulse-feature extraction from the first active route of a four-route RF envelope."""

from backend.simulation_functions import coerce_envelope_vector
from backend.simulation_functions import extract_complex_envelope_pulse_features


# Extract features from the first non-zero route, in route order 1 through 4.
# 参数 input_envelope_vector：输入包络向量。
# 参数 fft_size：fft尺寸；默认 1024.0。
# 参数 adc_full_scale：adcfull缩放；默认 1.0。
# 参数 envelope_threshold_adc：包络阈值adc；默认 12.0。
# 参数 envelope_smoothing：包络smoothing；默认 1.0。
# 参数 time：时间；默认 0.0。
# 参数 dt：dt；默认 0.0。
# 参数 state：状态；默认 None。
# 返回路径：extract_complex_envelope_pulse_features(envelopes, fft_size, adc_full_scale, envelope_threshold_adc, envelope_smoothing, time, dt, state)。
def process(
    input_envelope_vector,
    fft_size=1024.0,
    adc_full_scale=1.0,
    envelope_threshold_adc=12.0,
    envelope_smoothing=1.0,
    time=0.0,
    dt=0.0,
    state=None,
):
    """Extract features from the first non-zero route, in route order 1 through 4.

    A route is zero only when both its I and Q components are zero. If all
    routes are zero, route 4 is used so the extractor still receives a
    well-formed zero sample and its RF context.
    """
    envelopes = coerce_envelope_vector(input_envelope_vector, length=4)
    return extract_complex_envelope_pulse_features(
        envelopes,
        fft_size,
        adc_full_scale,
        envelope_threshold_adc,
        envelope_smoothing,
        time,
        dt,
        state,
    )
