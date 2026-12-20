import Tab from "react-bootstrap/Tab";
import Tabs from "react-bootstrap/Tabs";
import HostelView1 from "../../components/HostelView/Hostelview1";
import HostelView2 from "../../components/HostelView/Hostelvie2";
import HostelView3 from "../../components/HostelView/HostelView3";
import HostelView4 from "../../components/HostelView/HostelView4";
import AvailabilityTab from "../../components/AvailabilityTab/Availability";
import ProceedButton from "../../components/ProceedButton/ProceedButton";
import MGHview1 from "../../components/HostelView/MGHview1";
import BH1view1 from "../../components/HostelView/BH1view1";

import { mbhA } from "../../components/HostelSeats/Mbha";
import { mbhB } from "../../components/HostelSeats/Mbhb";
import { mbhF } from "../../components/HostelSeats/Mbhf";
import { bh6 } from "../../components/HostelSeats/Bh6";
import { bh7 } from "../../components/HostelSeats/Bh7";
import { bh3 } from "../../components/HostelSeats/Bh3";
import { bh1 } from "../../components/HostelSeats/Bh1";
import { bh2 } from "../../components/HostelSeats/Bh2";
import { bh4 } from "../../components/HostelSeats/Bh4";
import { bh5 } from "../../components/HostelSeats/Bh5";
import { bh7e } from "../../components/HostelSeats/Bh7E";
import { gh2 } from "../../components/HostelSeats/Gh2";
import { gh1 } from "../../components/HostelSeats/Gh1";
import { mgh2020 } from "../../components/HostelSeats/mgh2020";
import { mgh_p2_a } from "../../components/HostelSeats/MghPhase2A";
import { mgh_p2_b } from "../../components/HostelSeats/MghPhase2B";



import { useCallback, useEffect, useRef, useState } from "react";
import Steps from "../../components/Navbar/Steps";
import StepProcessBar from "../../components/StepProcessBar/StepProcessBar";
import ProcessBar from "../../components/StepProcessBar/ProcessBar";
import FirstYear from "../../components/StepProcessBar/FirstYearProcessBar";
import { useSession } from "../../components/ProtectedPath/SessionContext";
import axiosInstance from "../../Helper/axiosInstance";
import { useRoomUpdatesSSE } from "../../Helper/useRoomUpdatesSSE";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

// Immutably patch only affected floors/wings so HostelView updates cleanly
function patchHostelState(setState, updatesById) {
  setState((prev) => {
    let hostelChanged = false;
    const nextHostel = { ...prev };

    for (const floor in prev) {
      const floorData = prev[floor];
      if (!floorData || typeof floorData !== "object") continue;

      let floorChanged = false;
      const nextFloor = { ...floorData };

      for (const wing in floorData) {
        const wingRooms = floorData[wing];
        if (!Array.isArray(wingRooms)) continue;

        let wingChanged = false;
        const nextWing = wingRooms.map((room) => {
          const patch = updatesById.get(room.roomId);
          if (!patch) return room;

          const nextVacant =
            patch.vacant_seats !== undefined && !Number.isNaN(Number(patch.vacant_seats))
              ? Number(patch.vacant_seats)
              : room.no_of_vacant;

          const nextTotal =
            patch.total_seats !== undefined && !Number.isNaN(Number(patch.total_seats))
              ? Number(patch.total_seats)
              : room.no_of_available_seats;

          const nextAvailable =
            patch.available !== undefined || patch.block !== undefined
              ? Boolean(Number(patch.available ?? 1)) && !Boolean(Number(patch.block ?? 0))
              : room.isAvailable;

          if (
            nextVacant === room.no_of_vacant &&
            nextTotal === room.no_of_available_seats &&
            nextAvailable === room.isAvailable
          ) {
            return room;
          }

          wingChanged = true;
          return {
            ...room,
            isAvailable: nextAvailable,
            no_of_vacant: nextVacant,
            no_of_available_seats: nextTotal,
          };
        });

        if (wingChanged) {
          nextFloor[wing] = nextWing;
          floorChanged = true;
        }
      }

      if (floorChanged) {
        nextHostel[floor] = nextFloor;
        hostelChanged = true;
      }
    }

    return hostelChanged ? nextHostel : prev;
  });
}

function JustifiedExample() {
  const [selectedHostel, setSelectedHostel] = useState("");
  const [selectedRoom, setSelectedRoom] = useState({
    hname: "",
    roomID: "",
    roomNo: null,
  });
  const [roomDetails, setRoomDetails] = useState({});

  const [mbhAState, setMbhAState] = useState(mbhA);
  const [mbhBState, setMbhBState] = useState(mbhB);
  const [mbhFState, setMbhFState] = useState(mbhF);
  const [bh6State, setBh6State] = useState(bh6);
  const [bh7State, setBh7State] = useState(bh7);
  const [bh3State, setBh3State] = useState(bh3);
  const [bh1State, setBh1State] = useState(bh1);
  const [bh4State, setBh4State] = useState(bh4);
  const [bh7eState, setBh7eState] = useState(bh7e);
  const [gh2State, setGh2State] = useState(gh2);
  const [gh1State, setGh1State] = useState(gh1);
  const [mgh2020State, setMgh2020State] = useState(mgh2020);
  const [mghP2AState, setMghP2AState] = useState(mgh_p2_a);
  const [mghP2BState, setMghP2BState] = useState(mgh_p2_b);

  // Example backend data
  const [backendData, setBackendData] = useState(null);

  const [fetchedData, setFetchedData] = useState(null);

  const [sem, setSem] = useState();
  const [course, setCourse] = useState();
  const [gender, setGender] = useState();

  const { session, updateSession } = useSession();
  const navigate = useNavigate();

  const getRoomData = async ({ silent = false } = {}) => {
    try {
      let url = (session?.sem === '1') ? `/first_year_get_room_details.php` : `/get_room_details.php`;

      let res = axiosInstance.post(url, {
        code: session.code,
        rollno: session?.roll,
        application_id: session?.application_id,
      });

      // Skip loading toast during silent SSE reconnect sync
      if (!silent) {
        await toast.promise(res, {
          loading: "Fetching rooms for you.",
          success: (data) => {
            // console.log(data?.data);
            return data?.data?.message;
          },
          error: (data) => {
            // console.log('error data', data);
            return data?.response?.data.message;
          },
        });
      }

      res = await res;

      //console.log('allotment layout: line-104', res);

      if (res?.data?.isBooked === true) {
        updateSession({ stepIndex: 6 ,step:6});
        // navigate("/confirmationPage");
        return;
      }

      if (res?.data?.status === "success") {
        setFetchedData(res?.data?.rooms);
        setSem(res?.data?.sem);
        setCourse(res?.data?.course);
        setGender(res?.data?.gender);
        //  updateSession({ stepIndex: 6 ,step:6});
        // hostel_name,room_no, total_seats,filled_seats,vacant_seats,
      }
    } catch (error) {
      console.error("Error accepting request.", error);
    }
  };

  useEffect(() => {
    getRoomData();
  }, []);

  const selectedRoomRef = useRef(selectedRoom);
  selectedRoomRef.current = selectedRoom;

  const getRoomDataRef = useRef(getRoomData);
  getRoomDataRef.current = getRoomData;

  // Apply live SSE room updates to hostel state
  const handleLiveRoomUpdates = useCallback((updates) => {
    const updatesById = new Map();
    for (const item of updates) {
      if (!item || typeof item !== "object") continue;
      const roomId = item.roomId
        ? String(item.roomId)
        : item.hostel_name && item.room_no !== undefined && item.room_no !== null
          ? `${item.hostel_name}_${item.room_no}`
          : "";
      if (roomId) {
        updatesById.set(roomId, item);
      }
    }

    if (updatesById.size === 0) return;

    patchHostelState(setMbhAState, updatesById);
    patchHostelState(setMbhBState, updatesById);
    patchHostelState(setMbhFState, updatesById);
    patchHostelState(setBh6State, updatesById);
    patchHostelState(setBh7State, updatesById);
    patchHostelState(setBh3State, updatesById);
    patchHostelState(setBh4State, updatesById);
    patchHostelState(setBh1State, updatesById);
    patchHostelState(setBh7eState, updatesById);
    patchHostelState(setGh2State, updatesById);
    patchHostelState(setGh1State, updatesById);
    patchHostelState(setMgh2020State, updatesById);
    patchHostelState(setMghP2AState, updatesById);
    patchHostelState(setMghP2BState, updatesById);

    // Deselect room if it became full or unavailable while selected
    const currentSelected = selectedRoomRef.current;
    if (currentSelected?.roomID && updatesById.has(currentSelected.roomID)) {
      const patch = updatesById.get(currentSelected.roomID);
      const becameFull =
        patch.vacant_seats !== undefined && Number(patch.vacant_seats) <= 0;
      const becameUnavailable =
        (patch.available !== undefined && !Number(patch.available)) ||
        (patch.block !== undefined && Boolean(Number(patch.block)));

      if (becameFull || becameUnavailable) {
        setSelectedRoom({
          hname: "",
          roomID: "",
          roomNo: null,
        });
        toast.error(
          `Room ${currentSelected.roomNo ?? patch.room_no ?? ""} was just booked or made unavailable. Please select another room.`
        );
      }
    }
  }, []);

  // Silently refetch rooms after SSE reconnect to catch missed updates
  const handleSseReconnect = useCallback(() => {
    getRoomDataRef.current?.({ silent: true });
  }, []);

  const { connectionStatus } = useRoomUpdatesSSE({
    onRoomUpdates: handleLiveRoomUpdates,
    onReconnect: handleSseReconnect,
  });

  const processFetchedData = () => {
    ////console.log('i am fetched data', fetchedData);
    if (fetchedData) {
      setBackendData(
        fetchedData.map((item) => ({
          roomId: `${item.hostel_name}_${item.room_no}`,
          isAvailable:
            Boolean(Number(item.available)) && !Boolean(Number(item.block)),
          no_of_vacant: Number(item.vacant_seats),
          no_of_available_seats: Number(item.total_seats),
        }))
      );
    }
  };

  useEffect(() => {
    processFetchedData();
    //console.log('hhhsbdhshdfhgsdhfhsdfsfsd', sem, course, gender);
  }, [fetchedData]);

  const [hostelAvailabilityMap, setHostelAvailabilityMap] = useState({});

  const updateRoomData = (hostelName, state, setState, backendData) => {
    const newState = { ...state };
    let isAnyRoomAvailable = false;

    for (const floor in newState) {
      for (const wing in newState[floor]) {
        newState[floor][wing] = newState[floor][wing].map((room) => {
          const backendRoomData = backendData.find(
            (data) => data.roomId === room.roomId
          );
          if (backendRoomData) {
            const isAvailable = backendRoomData.isAvailable;
            if (isAvailable) isAnyRoomAvailable = true;

            return {
              ...room,
              isAvailable: isAvailable,
              no_of_vacant: backendRoomData.no_of_vacant,
              no_of_available_seats: backendRoomData.no_of_available_seats,
            };
          }
          return room;
        });
      }
    }

    setState(newState);

    // Update hostel availability map
    setHostelAvailabilityMap((prev) => ({
      ...prev,
      [hostelName]: isAnyRoomAvailable,
    }));
  };
  

  useEffect(() => {
    if (backendData) {
      updateRoomData("MBH-A", mbhAState, setMbhAState, backendData);
      updateRoomData("MBH-B", mbhBState, setMbhBState, backendData);
      updateRoomData("MBH-F", mbhFState, setMbhFState, backendData);
      updateRoomData("BH-6", bh6State, setBh6State, backendData);
      updateRoomData("BH-7", bh7State, setBh7State, backendData);
      updateRoomData("BH-3", bh3State, setBh3State, backendData);
      updateRoomData("BH-4", bh4State, setBh4State, backendData);
      updateRoomData("BH-1", bh1State, setBh1State, backendData);
      updateRoomData("BH-7E", bh7eState, setBh7eState, backendData);
      updateRoomData("GH-2", gh2State, setGh2State, backendData);
      updateRoomData("GH-1", gh1State, setGh1State, backendData);
      updateRoomData("MGH-2020", mgh2020State, setMgh2020State, backendData);
      updateRoomData("MGH-P2A", mghP2AState, setMghP2AState, backendData);
      updateRoomData("MGH-P2B", mghP2BState, setMghP2BState, backendData);
    }
  }, [backendData]);
  
  useEffect(() => {
    //console.log("Selected hostel updated:", selectedHostel);
  }, [selectedHostel]);

  function handleClick() {
    //console.log("selected room", selectedRoom);
  }

  const handleHostelChange = (hostel) => {
    if (selectedHostel !== hostel) {
      //console.log("selected hostel1: ", hostel);
      setSelectedHostel((pre) => hostel);
      setSelectedRoom({
        hname: "",
        roomID: "",
        roomNo: null,
      });
    }
  };

  const [hostelEligibility, setHostelEligibility] = useState([]);

  useEffect(() => {
    axiosInstance.get('/get_hostel_eligibility.php')
      .then(res => setHostelEligibility(res.data))
      .catch(err => console.error("Eligibility fetch error", err));
  }, []);

  const show = (hostelName) => {
    return hostelEligibility.some(entry =>
      entry.hostel_name === hostelName &&
      entry.gender === gender &&
      entry.allowed_course_sem.includes(course + sem)
    );
  };



  return (
    <>
      <Steps />
      <div className=" hidden md:block">
        {/* <FirstYear /> */}
        {session?.sem === "1" ? <FirstYear /> : <StepProcessBar />}
      </div>
      <div className=" p-7  sticky top-7 z-1 bg-zinc-50">
        <h1 className="text-center bold text-4xl m-auto font-black ">
          Available Hostels
        </h1>
        {/* Live SSE connection status */}
        {connectionStatus !== "idle" && (
          <div className="mt-2 flex items-center justify-center gap-2 text-xs font-medium text-slate-600">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                connectionStatus === "connected" ? "bg-green-500" : "bg-amber-500"
              }`}
            />
            <span>
              {connectionStatus === "connected"
                ? "Live room updates active"
                : "Connecting to live updates..."}
            </span>
          </div>
        )}
      </div>

      <Tabs
        defaultActiveKey={selectedHostel}
        id="justify-tab-example"
        className=" bg-slate-300 font-bold text-zinc-50 text-1xl sticky top-24 z-1 overflow-scroll"
        justify
        onSelect={handleHostelChange}
      >
        {show("MBH-A") && (
          <Tab eventKey="MBH-A" title="MBH-A" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView3
              floor="Ground Floor"
              hname="MBH-A"
              roomsDetails={mbhA.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="First Floor"
              hname="MBH-A"
              roomsDetails={mbhAState.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Second Floor"
              hname="MBH-A"
              roomsDetails={mbhAState.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Third Floor"
              hname="MBH-A"
              roomsDetails={mbhAState.tf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fourth Floor"
              hname="MBH-A"
              roomsDetails={mbhAState.fof}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fifth Floor"
              hname="MBH-A"
              roomsDetails={mbhAState.fif}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-1") && (
          <Tab eventKey="BH-1" title="BH-1" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <BH1view1
              floor="Ground Floor"
              hname="BH-1"
              roomsDetails={bh1.gf}
              newSelectedRoom={selectedRoom.roomID}
              extraThings={{
                in_1: "Stairs",
                in_2: "Washroom ",
                in_3: "Back Exit",

                os_1: "A Block Entry",
                os_2: "Water Cooler ",
                os_3: "B Block Entry",
              }}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-1",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <BH1view1
              floor="First Floor"
              hname="BH-1"
              roomsDetails={bh1.ff}
              newSelectedRoom={selectedRoom.roomID}
              extraThings={{
                in_1: "Stairs",
                in_2: "Musicroom ",
                in_3: "Stairs",
                in_4: "Gym Room ",
                in_5: "Stairs",
                os_1: "Elec Store",
                os_2: "Water Cooler ",
                os_3: "Elec Store",
                os_4: "Wash Room",
                os_5: "Elec Store",
              }}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-1",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <BH1view1
              floor="Second Floor"
              hname="BH-1"
              roomsDetails={bh1.sf}
              newSelectedRoom={selectedRoom.roomID}
              extraThings={{
                in_1: "Stairs",
                in_2: "Wasroom ",
                in_3: "Stairs",
                in_4: "Wasroom ",
                in_5: "Stairs",
                os_1: "Elec Store",
                os_2: "Wasroom ",
                os_3: "Elec Store",
                os_4: "Wash Room",
                os_5: "Elec Store ",
              }}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-1",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-2") && (
          <Tab eventKey="BH-2" title="BH-2" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView3
              floor="Ground Floor"
              hname="BH-2"
              roomsDetails={bh2.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-2",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="First Floor"
              hname="BH-2"
              roomsDetails={bh2.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-2",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Second Floor"
              hname="BH-2"
              roomsDetails={bh2.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-2",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-5") && (
          <Tab eventKey="BH-5" title="BH-5" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView4
              floor="Ground Floor"
              hname="BH-5"
              roomsDetails={bh5.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-5",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="First Floor"
              hname="BH-5"
              roomsDetails={bh5.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-5",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Second Floor"
              hname="BH-5"
              roomsDetails={bh5.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-5",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("MBH-B") && (
          <Tab eventKey="MBH-B" title="MBH-B" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView3
              floor="Ground Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="First Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Second Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Third Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.tf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fourth Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.fof}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fifth Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.fif}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Sixth Floor"
              hname="MBH-B"
              roomsDetails={mbhBState.sif}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-A",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("MBH-F") && (
          <Tab eventKey="MBH-F" title="MBH-F" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView3
              floor="Ground Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="First Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Second Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Third Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.tf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fourth Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.fof}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView3
              floor="Fifth Floor"
              hname="MBH-F"
              roomsDetails={mbhFState.fif}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-3") && (
          <Tab eventKey="BH-3" title="BH-3" className="xyz  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView4
              floor="Ground Floor"
              hname="BH-3"
              roomsDetails={bh3State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="First Floor"
              hname="BH-3"
              roomsDetails={bh3State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Second Floor"
              hname="BH-3"
              roomsDetails={bh3State.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-4") && (
          <Tab eventKey="BH-4" title="BH-4" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView4
              floor="Ground Floor"
              hname="BH-4"
              roomsDetails={bh4State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="First Floor"
              hname="BH-4"
              roomsDetails={bh4State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Second Floor"
              hname="BH-4"
              roomsDetails={bh4State.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-6") && (
          <Tab eventKey="BH-6" title="BH-6" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView4
              floor="Ground Floor"
              hname="BH-6"
              roomsDetails={bh6State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="First Floor"
              hname="BH-6"
              roomsDetails={bh6State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Second Floor"
              hname="BH-6"
              roomsDetails={bh6State.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-7") && (
          <Tab eventKey="BH-7" title="BH-7" className="  ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <HostelView4
              floor="Ground Floor"
              hname="BH-7"
              roomsDetails={bh7State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="First Floor"
              hname="BH-7"
              roomsDetails={bh7State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Second Floor"
              hname="BH-7"
              roomsDetails={bh7State.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView4
              floor="Third Floor"
              hname="BH-7"
              roomsDetails={bh7State.tf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "MBH-F",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("BH-7E") && (
          <Tab eventKey="BH-7E" title="BH-7E" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />
            <HostelView1
              floor="Ground Floor"
              roomsDetails={bh7eState.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <HostelView1
              floor="First Floor"
              roomsDetails={bh7eState.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <HostelView1
              floor="Second Floor"
              roomsDetails={bh7eState.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <HostelView1
              floor="Third Floor"
              roomsDetails={bh7eState.tf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("GH-1") && (
          <Tab eventKey="GH-1" title="GH-1" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />
            <HostelView1
              floor="Ground Floor"
              roomsDetails={gh1State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <HostelView1
              floor="First Floor"
              roomsDetails={gh1State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("GH-2") && (
          <Tab eventKey="GH-2" title="GH-2" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />
            <HostelView1
              floor="Ground Floor"
              roomsDetails={gh2State.gf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <HostelView1
              floor="First Floor"
              roomsDetails={gh2State.ff}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <HostelView1
              floor="Second Floor"
              roomsDetails={gh2State.sf}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}
        {show("MGH-PHASE-1") && (
          <Tab eventKey="MGH-PHASE-1" title="MGH-PHASE-1" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />

            <MGHview1
              floor="Ground Floor"
              roomsDetails={mgh2020State.gf}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Frontside ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <MGHview1
              floor="First Floor"
              roomsDetails={mgh2020State.ff}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Reading Room ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Second Floor"
              roomsDetails={mgh2020State.sf}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Gym Machine ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Third Floor"
              roomsDetails={mgh2020State.tf}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Reading Room",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fourth Floor"
              roomsDetails={mgh2020State.fof}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Reading Room ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fifth Floor"
              roomsDetails={mgh2020State.fif}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Reading Room ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Sixth Floor"
              roomsDetails={mgh2020State.sif}
              extraThings={{
                is_left: "Stairs",
                is_mid: "Store Room ",
                is_right: "Stairs",
                os_left: "Wash Room",
                os_mid: "Stairs / Lifts ",
                os_right: "Wash Room",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log("room details: ", room);
                setSelectedRoom({
                  hname: "BH-7E",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />

            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("MGH-P-2 A Block") && (
          <Tab eventKey="MGH-P-2 A Block" title="MGH-P-2 A Block" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />
            <MGHview1
              floor="First Floor"
              roomsDetails={mghP2AState.gf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Second Floor"
              roomsDetails={mghP2AState.ff}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Third Floor"
              roomsDetails={mghP2AState.sf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fourth Floor"
              roomsDetails={mghP2AState.tf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fifth Floor"
              roomsDetails={mghP2AState.fof}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Sixth Floor"
              roomsDetails={mghP2AState.fif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Seventh Floor"
              roomsDetails={mghP2AState.sif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Eighth Floor"
              roomsDetails={mghP2AState.sef}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Nineth Floor"
              roomsDetails={mghP2AState.eif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Tenth Floor"
              roomsDetails={mghP2AState.nif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Eleventh Floor"
              roomsDetails={mghP2AState.tef}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}

        {show("MGH-P-2 B Block") && (
          <Tab eventKey="MGH-P-2 B Block" title="MGH-P-2 B Block" className=" ">
            <AvailabilityTab
              newSelectedRoom={selectedRoom.roomNo}
              hname={selectedHostel}
            />
            <MGHview1
              floor="First Floor"
              roomsDetails={mghP2BState.gf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Second Floor"
              roomsDetails={mghP2BState.ff}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Third Floor"
              roomsDetails={mghP2BState.sf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fourth Floor"
              roomsDetails={mghP2BState.tf}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Fifth Floor"
              roomsDetails={mghP2BState.fof}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <MGHview1
              floor="Sixth Floor"
              roomsDetails={mghP2BState.fif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Seventh Floor"
              roomsDetails={mghP2BState.sif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Eighth Floor"
              roomsDetails={mghP2BState.sef}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Nineth Floor"
              roomsDetails={mghP2BState.eif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Tenth Floor"
              roomsDetails={mghP2BState.nif}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />{" "}
            <MGHview1
              floor="Eleventh Floor"
              roomsDetails={mghP2BState.tef}
              extraThings={{
                is_left: "",
                is_mid: "Lift / Stairs ",
                is_right: " ",
                os_left: "Toilets",
                os_mid: "Space ",
                os_right: "Toilets",
              }}
              newSelectedRoom={selectedRoom.roomID}
              changeSelectedRoom={(room) => {
                ////console.log("gvvvv");
                //console.log('room details: ', room);
                setSelectedRoom({
                  hname: "BH-7EMGH-P-2 A Block",
                  roomID: room.id,
                  roomNo: room.no,
                });
              }}
            />
            <ProceedButton
              newSelectedRoom={selectedRoom.roomID}
              handleClick={handleClick}
            />
          </Tab>
        )}
      </Tabs>
    </>
  );
}

export default JustifiedExample;
