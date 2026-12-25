// 只给 GitHub 的 Mac 机器用：像人一样按住鼠标拖一下。用法：drag x1 y1 x2 y2
import CoreGraphics
import Foundation
let a = CommandLine.arguments.dropFirst().compactMap { Double($0) }
func post(_ t: CGEventType, _ x: Double, _ y: Double) { CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: CGPoint(x: x, y: y), mouseButton: .left)?.post(tap: .cghidEventTap); usleep(40000) }
post(.mouseMoved, a[0], a[1]); usleep(300000); post(.leftMouseDown, a[0], a[1]); usleep(300000)
for i in 1...40 { let f = Double(i) / 40; post(.leftMouseDragged, a[0] + (a[2] - a[0]) * f, a[1] + (a[3] - a[1]) * f) }
usleep(600000); post(.leftMouseUp, a[2], a[3]); usleep(300000)
