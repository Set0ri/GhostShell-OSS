import AppKit
import ApplicationServices

// Match both the WindowServer ID and a unique, settable accessibility frame.
typealias Record = [String: Any]
func windows() -> [Record] {
    let visible = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements], kCGNullWindowID) as? [Record] ?? []
    return visible.compactMap { w in
        guard w["kCGWindowLayer"] as? Int == 0, let id=w["kCGWindowNumber"] as? Int,
              let pid=w["kCGWindowOwnerPID"] as? Int32,
              let owner=NSRunningApplication(processIdentifier: pid), owner.activationPolicy == .regular,
              let bundle=owner.bundleIdentifier, let started=owner.launchDate,
              let bounds=w["kCGWindowBounds"] as? Record,
              let width=bounds["Width"] as? CGFloat, let height=bounds["Height"] as? CGFloat,
              width>=160, height>=100 else {return nil}
        return ["id":id,"pid":pid,"app":bundle,"name":owner.localizedName ?? bundle,
                "start":started.timeIntervalSince1970,"frame":bounds]
    }
}
func read(_ w: AXUIElement, _ key: String) -> CFTypeRef? {
    var v: CFTypeRef?
    return AXUIElementCopyAttributeValue(w,key as CFString,&v) == .success ? v : nil
}
func change(_ req: Record, _ restore: Bool) -> Record {
    guard AXIsProcessTrusted(), let id=req["id"] as? Int, let pid=req["pid"] as? Int32,
          let current=windows().first(where:{$0["id"] as? Int == id}),
          current["pid"] as? Int32 == pid, current["app"] as? String == req["app"] as? String,
          current["start"] as? Double == req["start"] as? Double,
          let frame=req["frame"] as? NSDictionary, frame.isEqual(current["frame"]),
          let rect=CGRect(dictionaryRepresentation:frame), let dx=req["dx"] as? CGFloat, abs(dx)==12,
          let screen=NSScreen.screens.first(where:{ s in
            guard let num=s.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? UInt32 else{return false}
            return CGDisplayBounds(num).contains(rect)
          }), let primary=NSScreen.screens.first else{return [:]}
    let vf=screen.visibleFrame
    let work=CGRect(x:vf.minX,y:primary.frame.height-vf.maxY,width:vf.width,height:vf.height)
    let next=rect.offsetBy(dx:restore ? -dx : dx,dy:0)
    guard work.contains(next), work.contains(rect), rect.width<work.width-4, rect.height<work.height-4 else{return [:]}
    let app=AXUIElementCreateApplication(pid)
    AXUIElementSetMessagingTimeout(app,0.18)
    guard let all=read(app,kAXWindowsAttribute) as? [AXUIElement] else{return [:]}
    let matches=all.filter { w in
        var pos=CGPoint.zero, size=CGSize.zero
        guard let p=read(w,kAXPositionAttribute), let s=read(w,kAXSizeAttribute),
              CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID(),
              AXValueGetValue(p as! AXValue,.cgPoint,&pos), AXValueGetValue(s as! AXValue,.cgSize,&size)
        else{return false}
        return CGRect(origin:pos,size:size)==rect
    }
    guard matches.count==1,let w=matches.first,read(w,kAXSubroleAttribute) as? String == kAXStandardWindowSubrole,
          read(w,kAXMinimizedAttribute) as? Bool == false, read(w,"AXFullScreen") as? Bool != true,
          (read(w,"AXSheets") as? [AXUIElement] ?? []).isEmpty else{return [:]}
    var pos=next.origin
    guard let point=AXValueCreate(.cgPoint,&pos), let front=NSWorkspace.shared.frontmostApplication,
          front.processIdentifier != pid, NSEvent.pressedMouseButtons==0,
          !rect.insetBy(dx:-40,dy:-40).contains(CGEvent(source:nil)?.location ?? rect.origin),
          restore || CGEventSource.secondsSinceLastEventType(.combinedSessionState,eventType:.keyDown)>4,
          AXUIElementSetAttributeValue(w,kAXPositionAttribute as CFString,point) == .success else{return [:]}
    var receipt=req
    receipt["frame"]=next.dictionaryRepresentation
    receipt["ok"]=true
    return receipt
}
// Read-only window tracking needs neither Accessibility control nor a
// screen capture. Return desktop points and the same z-order as the JXA path.
func ledges(excluding pid: Int32) throws -> [Record] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements],
                                                kCGNullWindowID) as? [Record] else {
        throw CocoaError(.fileReadUnknown)
    }
    let front = NSWorkspace.shared.frontmostApplication?.processIdentifier
    var rows: [Record] = []
    for w in list {
        guard w["kCGWindowLayer"] as? Int == 0,
              let id = w["kCGWindowNumber"] as? Int, id > 0,
              let process = w["kCGWindowOwnerPID"] as? Int32, process != pid,
              let owner = w["kCGWindowOwnerName"] as? String,
              !["Window Server", "Dock", "Control Center"].contains(owner),
              !owner.lowercased().contains("ghostshell"),
              let bounds = w["kCGWindowBounds"] as? NSDictionary,
              let frame = CGRect(dictionaryRepresentation: bounds),
              frame.width >= 160, frame.height >= 100 else { continue }
        let x = Int(frame.minX.rounded()), y = Int(frame.minY.rounded())
        let width = Int(frame.width.rounded()), height = Int(frame.height.rounded())
        let name = w["kCGWindowName"] as? String ?? ""
        let title = name.isEmpty ? owner : (name.contains(owner) ? name : owner + " - " + name)
        rows.append(["hwnd": id, "owner": owner, "title": String(title.prefix(80)),
                     "x": x, "y": y, "width": width, "height": height, "topLedgeY": y,
                     "leftEdgeX": x, "rightEdgeX": x + width, "isForeground": front == process,
                     "zIndex": rows.count])
        if rows.count == 12 { break }
    }
    return rows
}

let op=CommandLine.arguments[1]
let req=(try JSONSerialization.jsonObject(with:Data(CommandLine.arguments[2].utf8))) as! Record
let result:Any
if op=="ledges", let pid = req["pid"] as? Int32 { result = try ledges(excluding: pid) }
else if op=="list" {result=windows()}
else {result=change(req,op=="restore")}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:result))
