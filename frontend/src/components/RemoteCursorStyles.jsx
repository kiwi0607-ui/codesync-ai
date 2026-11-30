
export default function RemoteCursorStyles({ users }) {
  const styles = users
    .map(
      (user) => `
        .yRemoteSelection-${user.id} {
          background-color: ${user.color}33;
        }

        .yRemoteSelectionHead-${user.id} {
          border-left: 2px solid ${user.color};
          border-top: 2px solid ${user.color};
          border-bottom: 2px solid ${user.color};
          position: absolute;
          height: 100%;
          box-sizing: border-box;
        }
      `
    )
    .join("\n");

  return <style>{styles}</style>;
}
